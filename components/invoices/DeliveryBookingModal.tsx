"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  Copy,
  Info,
  Loader2,
  MapPin,
  MessageSquare,
  Package,
  RefreshCw,
  Send,
  Store,
  Truck,
  Undo2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { smaxChatApi } from "@/lib/api/smaxChat";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { useBranches } from "@/lib/hooks/useBranches";
import { useAuthStore } from "@/lib/store/auth";
import type { Invoice } from "@/lib/types/invoice";
import type { Order } from "@/lib/types/order";
import { buildDefaults, formatPhone } from "./ShippingLabelA6Modal";
import { parseBookingText, receiverForDoc } from "./deliveryBookingText";

/**
 * Đặt xe giao hàng: soạn tin từ hóa đơn hoặc đơn đặt hàng (sửa được), gửi vào nhóm Zalo
 * đặt xe qua kênh cố định của công ty (backend cấu hình). Người gửi mặc định là nhân viên
 * đang thao tác. Nhiều chứng từ: 1 tin với Người nhận 1, 2… theo thứ tự sắp xếp được (thứ tự giao).
 */

type Payer = "sender" | "receiver";
const PAYER_LABEL: Record<Payer, string> = {
  sender: "Người gửi",
  receiver: "Người nhận",
};

// 1 khối của tin đặt xe (khối cách nhau 1 dòng trống)
interface MsgBlock {
  kind: "title" | "section" | "footer";
  heading?: string;
  lines: string[];
}

// Yêu cầu phương tiện: ghi vào tin để nhà xe điều xe phù hợp
const VEHICLES = ["Thông thường", "Cồng kềnh", "Baga mức 1", "Baga mức 2", "Baga mức 3"] as const;
type Vehicle = (typeof VEHICLES)[number];

// SĐT khách trùng được hệ thống thêm hậu tố ".1", ".2"… → bỏ khi gửi đặt xe
const cleanPhone = (phone: string) => phone.trim().replace(/\.\d+$/, "");

// Tên khách gửi nhà xe: bỏ loại khách đầu tên ("Khách buôn", "Khách lẻ") và mã sale cuối tên "(Sale 1 - A1)"
const cleanName = (name: string) =>
  name
    .trim()
    .replace(/^khách\s+(buôn|lẻ)\s+/i, "")
    .replace(/\s*\(\s*sale\b[^()]*\)\s*$/i, "")
    .trim();

const line = (...parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join(" - ");

/** "11:20 18/12" */
export const timeDayMonth = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}`;
};

// Giới hạn độ dài tin (backend MaxLength 2000)
const MAX_TEXT = 2000;

// Chứng từ đặt xe: hóa đơn hoặc đơn đặt hàng (không gộp 2 loại trong 1 tin)
type BookingDoc = Invoice | Order;

// Tổng khối lượng chứng từ (kg): lấy khối lượng đã lưu trên chứng từ (cùng số in phiếu giao hàng);
// chưa có thì tính như màn Bán hàng: khối lượng vận chuyển của sản phẩm, thiếu thì lấy khối lượng tịnh
const totalWeightKg = (doc: BookingDoc): number => {
  const saved = Number((doc as any).delivery?.weight) || 0;
  if (saved > 0) {
    const unit = String((doc as any).delivery?.weightUnit || "g").toLowerCase();
    return unit === "kg" ? saved : saved / 1000;
  }
  const lines: any[] = (doc as any).details ?? (doc as any).items ?? [];
  let grams = 0;
  for (const l of lines) {
    const p = l.product;
    if (!p) continue;
    const ship = p.shippingWeight != null && Number(p.shippingWeight) > 0;
    const w = Number(ship ? p.shippingWeight : p.weight) || 0;
    const unit = String((ship ? p.shippingWeightUnit : p.weightUnit) || "g").toLowerCase();
    grams += (unit === "kg" ? w * 1000 : w) * (Number(l.quantity) || 0);
  }
  return grams / 1000;
};

// Làm tròn 1 chữ số thập phân, dấu phẩy, bỏ ",0" (26.84 → "26,8"; 27.0 → "27"); 0 → ""
const formatKg = (kg: number) => {
  const r = Math.round(kg * 10) / 10;
  return r > 0 ? String(r).replace(".", ",") : "";
};

interface Receiver {
  docId: number;
  /** Phiếu ký gửi gộp chung tin với hóa đơn (gửi kèm consignmentIds). */
  consignment: boolean;
  code: string;
  name: string;
  phone: string;
  address: string;
  note: string;
  /** Tổng khối lượng (kg, dạng "26,8") — sửa được */
  weight: string;
  /** Chứng từ giao qua chành → người nhận là chành xe */
  viaCarrier: boolean;
}

const toReceiver = (doc: BookingDoc): Receiver => {
  const d = buildDefaults(doc, null);
  const carrier = doc.deliveryMode === "carrier" ? doc.deliveryCarrier : null;
  if (carrier) {
    return {
      docId: doc.id,
      consignment: (doc as { kind?: string }).kind === "consignment",
      code: doc.code || "",
      name: carrier.name,
      phone: cleanPhone(formatPhone(carrier.phone)),
      address: line(carrier.yard ?? "", carrier.pickupAddress ?? ""),
      // Ghi chú kèm tên khách cuối để chành biết hàng của ai
      note: line(doc.code || "", cleanName(d.receiverName)),
      weight: formatKg(totalWeightKg(doc)),
      viaCarrier: true,
    };
  }
  return {
    docId: doc.id,
    consignment: (doc as { kind?: string }).kind === "consignment",
    code: doc.code || "",
    name: cleanName(d.receiverName),
    phone: cleanPhone(d.receiverPhone),
    address: d.address,
    note: doc.code || "",
    weight: formatKg(totalWeightKg(doc)),
    viaCarrier: false,
  };
};

/** Sửa tin đã gửi: điền sẵn từ tin cũ; gửi = thu hồi tin cũ + gửi tin mới. */
export interface DeliveryBookingEdit {
  logId: number;
  sentAt: string;
  userName: string;
  text: string;
}

type DeliveryBookingModalProps = {
  onClose: () => void;
  /** Mở từ "Đặt xe giao hàng" nhanh (mobile): quay lại bước chọn hóa đơn */
  onBack?: () => void;
  edit?: DeliveryBookingEdit;
} & (
  | { invoices: Invoice[]; orders?: never }
  | { orders: Order[]; invoices?: never }
);

export function DeliveryBookingModal(props: DeliveryBookingModalProps) {
  const { onClose, onBack, edit } = props;
  const isOrder = !!props.orders;
  const docs: BookingDoc[] = props.orders ?? props.invoices ?? [];
  const hasConsignment = docs.some((d) => (d as { kind?: string }).kind === "consignment");
  const docLabel = isOrder ? "đơn đặt hàng" : hasConsignment ? "chứng từ" : "hóa đơn";
  // Người gửi / chi nhánh theo chứng từ đầu tiên
  const doc = docs[0];
  const multi = docs.length > 1;
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const { data: branches } = useBranches();
  const target = useQuery({
    queryKey: ["deliveryBookingTarget"],
    queryFn: () => smaxChatApi.deliveryBookingTarget(),
    staleTime: 60_000,
    retry: false,
  });

  // Sửa tin: điền sẵn những gì đọc được từ tin cũ, phần còn lại lấy từ chứng từ
  const parsed = useMemo(() => (edit ? parseBookingText(edit.text) : null), [edit]);
  const [senderId, setSenderId] = useState<number | null>(userId);
  const [senderName, setSenderName] = useState(parsed?.sender?.name || "Diệp Trà");
  const [senderPhone, setSenderPhone] = useState(parsed?.sender?.phone ?? "");
  const [branchAddress, setBranchAddress] = useState(parsed?.sender?.address ?? "");
  const [receivers, setReceivers] = useState<Receiver[]>(() =>
    docs.map((d, i) => {
      const r = toReceiver(d);
      const old = parsed ? receiverForDoc(parsed, r.code, i, docs.length) : null;
      return old
        ? {
            ...r,
            name: old.name || r.name,
            phone: old.phone,
            address: old.address || r.address,
            note: old.note,
            weight: old.weight || r.weight,
          }
        : r;
    }),
  );
  const [payer, setPayer] = useState<Payer | null>(() =>
    parsed?.payer === PAYER_LABEL.sender ? "sender" : parsed?.payer === PAYER_LABEL.receiver ? "receiver" : null,
  );
  const [vehicle, setVehicle] = useState<Vehicle>(() =>
    (VEHICLES as readonly string[]).includes(parsed?.vehicle ?? "") ? (parsed!.vehicle as Vehicle) : "Thông thường",
  );
  const [sendError, setSendError] = useState<string | null>(null);
  // Sửa tin: giữ SĐT / địa chỉ người gửi của tin cũ tới khi đổi nhân viên
  const keepOldSender = useRef(!!parsed?.sender);

  const updateReceiver = (i: number, patch: Partial<Receiver>) =>
    setReceivers((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const moveReceiver = (i: number, to: number) =>
    setReceivers((rs) => {
      const next = [...rs];
      const [r] = next.splice(i, 1);
      next.splice(to, 0, r);
      return next;
    });
  const removeReceiver = (i: number) => setReceivers((rs) => rs.filter((_, j) => j !== i));

  const branchIdOf = (d: BookingDoc) => d.branch?.id ?? d.branchId;
  const branchId = branchIdOf(doc);
  const mixedBranches = docs.some((d) => branchIdOf(d) !== branchId);
  // Kho Hà Nội / Kho Sài Gòn: chỉ nhân sự phòng ban Lark tương ứng; chi nhánh khác: mọi nhân sự
  const senders = useQuery({
    queryKey: ["deliveryBookingSenders", branchId],
    queryFn: () => smaxChatApi.deliveryBookingSenders(branchId!),
    enabled: !!branchId,
    staleTime: 5 * 60_000,
  });
  // Backend trả sẵn tên + SĐT (mọi người dùng đều đặt xe được, không cần quyền xem người dùng);
  // người đang thao tác luôn có trong danh sách (mặc định chọn sẵn)
  const senderOptions = senders.data?.users;

  const sender = senderOptions?.find((u) => u.id === senderId);
  // SĐT theo nhân viên được chọn (sửa được sau đó)
  useEffect(() => {
    setSenderPhone((cur) => (keepOldSender.current ? cur : formatPhone(sender?.phone)));
  }, [sender?.id, sender?.phone]);
  // Địa chỉ chi nhánh của chứng từ (Cài đặt → Chi nhánh)
  const branchSaved = branches?.find((b) => b.id === branchId)?.address ?? "";
  useEffect(() => {
    setBranchAddress((cur) => (keepOldSender.current ? cur : branchSaved));
  }, [branchSaved]);

  // Tin theo mẫu: tiêu đề + mã chứng từ │ NGƯỜI GỬI │ NGƯỜI NHẬN (1, 2…) │ thanh toán, phương tiện, ghi chú.
  // Các khối cách nhau 1 dòng trống; xem trước dựng từ đúng các khối này nên khớp tin gửi đi.
  const single = receivers.length === 1;
  const noteLine = (r: Receiver) => (r.note.trim() ? `Ghi chú: ${r.note.trim()}` : "");
  const weightLine = (r: Receiver) => (r.weight.trim() ? `Khối lượng: ${r.weight.trim()} kg` : "");
  const blocks = ([
    {
      kind: "title",
      lines: ["🚚 ĐẶT XE GIAO HÀNG", receivers.map((r) => r.code).filter(Boolean).join(", ")],
    },
    { kind: "section", heading: "NGƯỜI GỬI", lines: [line(senderName, senderPhone), branchAddress] },
    ...receivers.map(
      (r, i): MsgBlock => ({
        kind: "section",
        heading: `NGƯỜI NHẬN${single ? "" : ` ${i + 1}`}`,
        lines: [r.name, r.phone, r.address, ...(single ? [] : [noteLine(r), weightLine(r)])],
      }),
    ),
    {
      kind: "footer",
      lines: [
        payer ? `Thanh toán: ${PAYER_LABEL[payer]}` : "",
        vehicle !== "Thông thường" ? `Phương tiện: ${vehicle}` : "",
        ...(single ? [noteLine(receivers[0]), weightLine(receivers[0])] : []),
      ],
    },
  ] as MsgBlock[]).map((b) => ({ ...b, lines: b.lines.map((l) => l.trim()).filter(Boolean) }));
  const text = blocks
    .filter((b) => b.lines.length > 0)
    .map((b) => [b.heading, ...b.lines].filter(Boolean).join("\n"))
    .join("\n\n");

  const queryClient = useQueryClient();
  const send = useMutation({
    mutationFn: () => {
      const ids = receivers.filter((r) => !r.consignment).map((r) => r.docId);
      // Phiếu ký gửi gộp chung tin với hóa đơn
      const consignmentIds = receivers.filter((r) => r.consignment).map((r) => r.docId);
      const docIds = isOrder
        ? ids.length > 1
          ? { orderIds: ids }
          : { orderId: ids[0] }
        : {
            ...(ids.length ? { invoiceIds: ids } : {}),
            ...(consignmentIds.length ? { consignmentIds } : {}),
          };
      setSendError(null);
      if (edit) {
        return smaxChatApi.editDeliveryBooking(edit.logId, {
          ...(isOrder ? { orderIds: ids } : { invoiceIds: ids, consignmentIds }),
          text,
        });
      }
      return smaxChatApi.bookDelivery({ ...docIds, text, confirmed: true });
    },
    onSuccess: () => {
      toast.success(
        edit
          ? "Đã thu hồi tin cũ và gửi tin mới vào nhóm đặt xe"
          : `Đã gửi tin đặt xe vào nhóm ${target.data?.groupName ?? "đặt xe"}`,
      );
      queryClient.invalidateQueries({ queryKey: ["delivery-booking-history"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-booking-candidates"] });
      onClose();
    },
    onError: (e: Error) => {
      // Sửa tin: lỗi thu hồi / gửi phải đọc được rõ → giữ trên màn hình, không chỉ toast
      const msg = e.message || (edit ? "Không sửa được tin đặt xe" : "Không gửi được tin đặt xe");
      if (edit) setSendError(msg);
      toast.error(msg, { duration: edit ? 10_000 : undefined });
    },
  });

  const receiverNo = (i: number) => (receivers.length > 1 ? ` ${i + 1}` : "");
  const noName = receivers.findIndex((r) => !r.name.trim());
  const noAddress = receivers.findIndex((r) => !r.address.trim());
  const missing = !sender
    ? "Chọn người gửi"
    : !senderName.trim()
      ? "Nhập tên người gửi"
      : !receivers.length
        ? "Chưa có người nhận"
        : noName >= 0
          ? `Nhập tên người nhận${receiverNo(noName)}`
          : noAddress >= 0
            ? `Nhập địa chỉ người nhận${receiverNo(noAddress)}`
            : !payer
              ? "Chọn bên thanh toán"
              : text.length > MAX_TEXT
                ? `Tin quá dài (${text.length}/${MAX_TEXT} ký tự) — bớt người nhận hoặc rút gọn`
                : null;
  const blocked = target.error
    ? (target.error as Error).message || "Không tải được kênh Zalo đặt xe"
    : target.data?.connectionError
      ? `Kênh "${target.data.channelName}" đang mất kết nối — không gửi được`
      : null;

  const input =
    "w-full border border-gray-200 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent";
  const label = "block text-sm text-gray-600 mb-1";
  const req = <span className="text-red-500">*</span>;
  const sectionTitle = "flex items-center gap-2 text-base font-semibold text-gray-900";

  const copyText = () =>
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success("Đã sao chép tin đặt xe"))
      .catch(() => toast.error("Không sao chép được"));


  // Portal ra body: mở từ trong 1 dòng bảng hóa đơn; chặn click lan lên dòng
  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center sm:p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}>
      <div
        className="bg-white sm:rounded-2xl shadow-xl w-full max-w-6xl h-full sm:h-auto sm:max-h-[94vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        {/* Tiêu đề */}
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Quay lại chọn hóa đơn"
                className="-ml-2 p-1.5 rounded-lg text-gray-600 hover:bg-gray-100">
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}
            <span className="w-11 h-11 rounded-xl bg-brand-soft hidden sm:flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5 text-brand" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2 flex-wrap">
                {edit ? "Sửa tin đặt xe" : "Đặt xe giao hàng"}
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                  {multi ? `${docs.length} ${docLabel}` : doc.code}
                </span>
              </h2>
              <p className="text-xs text-gray-500 flex items-center gap-1 min-w-0">
                {target.data ? (
                  <>
                    <span className="text-brand font-medium">{target.data.channelName}</span>
                    <ArrowRight className="w-3 h-3 shrink-0" />
                    <span className="truncate">{target.data.groupName ?? "Nhóm đặt xe"}</span>
                  </>
                ) : target.isLoading ? (
                  "Đang tải kênh Zalo đặt xe…"
                ) : null}
              </p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Đóng" className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Máy tính 3 cột: Người gửi + Vận chuyển │ Người nhận │ Xem trước (không phải cuộn).
            Điện thoại xếp dọc: Người gửi → Người nhận → Vận chuyển → Xem trước. */}
        <div className="flex-1 overflow-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_20rem] gap-6 items-start">
            {edit && (
              <div className="lg:col-span-3 flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
                <Info className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                <p>
                  Đang sửa tin đã gửi lúc{" "}
                  <b>{timeDayMonth(edit.sentAt)}</b>{" "}
                  ({edit.userName}). Khi gửi: <b>thu hồi tin cũ</b> trong nhóm Zalo rồi <b>gửi tin mới</b>. Thu hồi
                  không được thì tin mới không được gửi.
                </p>
              </div>
            )}
            {/* Người gửi */}
            <section className="min-w-0 space-y-3 lg:col-start-1 lg:row-start-1">
              <h3 className={sectionTitle}>
                <MapPin className="w-4 h-4 text-brand" />
                Người gửi
              </h3>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={label}>Nhân viên {req}</label>
                    <FilterSearchableSelect
                      size="form"
                      options={(senderOptions ?? []).map((u) => ({ value: String(u.id), label: u.name }))}
                      value={senderId ? String(senderId) : ""}
                      onChange={(v) => {
                        keepOldSender.current = false;
                        setSenderId(v ? Number(v) : null);
                      }}
                      placeholder="— Chọn nhân viên —"
                      searchPlaceholder="Tìm nhân viên…"
                    />
                  </div>
                  <div>
                    <label className={label}>SĐT người gửi</label>
                    <input value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} className={input} />
                  </div>
                </div>
                <div>
                  <label className={label}>Tên người gửi {req}</label>
                  <input value={senderName} onChange={(e) => setSenderName(e.target.value)} className={input} />
                </div>
                <div>
                  <label className={label}>
                    Địa chỉ chi nhánh{doc.branch?.name ? ` (${doc.branch.name})` : ""}
                  </label>
                  <textarea
                    value={branchAddress}
                    onChange={(e) => setBranchAddress(e.target.value)}
                    rows={2}
                    className={input}
                  />
                </div>
              </div>
            </section>


          {/* Người nhận */}
          <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            {mixedBranches && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Các {docLabel} thuộc nhiều chi nhánh — người gửi và địa chỉ lấy theo chi nhánh của {doc.code}.
              </p>
            )}
            <section className="space-y-3">
              <h3 className={sectionTitle}>
                <MapPin className="w-4 h-4 text-brand" />
                Người nhận
              </h3>
              {receivers.map((r, i) => (
                <div
                  key={`${r.consignment ? "kg" : "hd"}-${r.docId}`}
                  className={`space-y-3 ${receivers.length > 1 ? "rounded-xl border border-gray-200 p-3" : ""}`}>
                  {(receivers.length > 1 || r.viaCarrier) && (
                    <div className="flex items-center gap-1.5 text-sm font-medium text-gray-800">
                      {receivers.length > 1 && <span>Người nhận {i + 1}</span>}
                      {receivers.length > 1 && <span className="font-normal text-gray-500">· {r.code}</span>}
                      {r.viaCarrier && (
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">
                          Chành xe
                        </span>
                      )}
                      {receivers.length > 1 && (
                        <span className="ml-auto inline-flex gap-0.5">
                          <button
                            type="button"
                            onClick={() => moveReceiver(i, i - 1)}
                            disabled={i === 0}
                            title="Đưa lên trước"
                            className="rounded p-2 sm:p-0.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30">
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveReceiver(i, i + 1)}
                            disabled={i === receivers.length - 1}
                            title="Đưa xuống sau"
                            className="rounded p-2 sm:p-0.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30">
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeReceiver(i)}
                            title={`Bỏ ${docLabel} này khỏi chuyến`}
                            className="rounded p-2 sm:p-0.5 text-gray-500 hover:bg-red-50 hover:text-red-600">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      )}
                    </div>
                  )}
                  <div>
                    <label className={label}>
                      {r.viaCarrier ? "Tên chành xe" : "Tên khách hàng"} {req}
                    </label>
                    <input value={r.name} onChange={(e) => updateReceiver(i, { name: e.target.value })} className={input} />
                  </div>
                  <div>
                    <label className={label}>Số điện thoại</label>
                    <input value={r.phone} onChange={(e) => updateReceiver(i, { phone: e.target.value })} className={input} />
                  </div>
                  <div>
                    <label className={label}>
                      {r.viaCarrier ? "Địa chỉ chành xe" : "Địa chỉ giao hàng"} {req}
                    </label>
                    <textarea
                      value={r.address}
                      onChange={(e) => updateReceiver(i, { address: e.target.value })}
                      rows={2}
                      className={input}
                    />
                  </div>
                  <div className="grid grid-cols-[1fr_7rem] gap-3">
                    <div>
                      <label className={label}>Ghi chú</label>
                      <input
                        value={r.note}
                        onChange={(e) => updateReceiver(i, { note: e.target.value })}
                        className={input}
                      />
                    </div>
                    <div>
                      <label className={label}>Khối lượng (kg)</label>
                      <input
                        value={r.weight}
                        onChange={(e) => updateReceiver(i, { weight: e.target.value })}
                        inputMode="decimal"
                        className={input}
                      />
                    </div>
                  </div>
                </div>
              ))}
              {onBack && !edit && (
                <button
                  type="button"
                  onClick={onBack}
                  className="w-full h-11 rounded-xl border border-dashed border-gray-300 text-sm font-medium text-brand hover:bg-gray-50">
                  + Thêm hóa đơn / ký gửi
                </button>
              )}
            </section>
          </div>

            {/* Thông tin vận chuyển */}
            <section className="min-w-0 space-y-3 border-t pt-5 lg:col-start-1 lg:row-start-2">
              <h3 className={sectionTitle}>
                <Package className="w-4 h-4 text-brand" />
                Thông tin vận chuyển
              </h3>
              <div>
                <span className={label}>Bên thanh toán {req}</span>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Bên thanh toán">
                  {(
                    [
                      ["sender", Store],
                      ["receiver", User],
                    ] as const
                  ).map(([k, Icon]) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={payer === k}
                      onClick={() => setPayer(k)}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-medium transition-colors ${
                        payer === k
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                      }`}>
                      <Icon className="w-4 h-4" />
                      {PAYER_LABEL[k]}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className={label}>Yêu cầu phương tiện</span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Yêu cầu phương tiện">
                  {VEHICLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={vehicle === v}
                      onClick={() => setVehicle(v)}
                      className={`flex items-center gap-1 rounded-xl border px-3 py-2 text-sm transition-colors ${
                        vehicle === v
                          ? "border-brand bg-brand-soft text-brand font-medium"
                          : "border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                      }`}>
                      {vehicle === v && <Check className="w-3.5 h-3.5" />}
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </section>

          {/* Xem trước tin nhắn */}
          <div className="min-w-0 lg:col-start-3 lg:row-start-1 lg:row-span-2">
            <div className="rounded-2xl bg-gray-50 p-4 space-y-3 lg:sticky lg:top-0">
              <div className="flex items-center justify-between pb-3 border-b border-gray-200">
                <span className="flex items-center gap-2 text-sm font-medium text-gray-800">
                  <MessageSquare className="w-4 h-4 text-gray-500" />
                  Xem trước tin nhắn
                </span>
                <button
                  type="button"
                  onClick={copyText}
                  title="Sao chép tin"
                  aria-label="Sao chép tin"
                  className="p-1 rounded hover:bg-gray-200 text-gray-500">
                  <Copy className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-[#0068ff] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  Zalo
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">
                    {target.data?.groupName ?? "Nhóm đặt xe"}
                  </div>
                  {target.data?.channelName && (
                    <div className="text-xs text-gray-500 truncate">Gửi từ {target.data.channelName}</div>
                  )}
                </div>
              </div>
              {/* Dựng từ cùng các khối với tin gửi đi; tiêu đề khối in nhỏ, vạch ngăn trước Người gửi và phần cuối */}
              <div className="rounded-xl bg-cyan-bg border border-brand-border p-3 text-sm break-words space-y-3">
                {blocks.map((b, bi) =>
                  b.lines.length === 0 && !(b.kind === "footer" && !payer) ? null : (
                    <div
                      key={bi}
                      className={
                        b.kind === "footer" || b.heading === "NGƯỜI GỬI"
                          ? "border-t border-brand-border pt-3"
                          : ""
                      }>
                      {b.heading && (
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-0.5">
                          {b.heading}
                        </div>
                      )}
                      {b.kind === "footer" && !payer && (
                        <div className="text-gray-400">Thanh toán: chưa chọn</div>
                      )}
                      {b.lines.map((l, li) => (
                        <div
                          key={li}
                          className={
                            b.kind === "title" && li === 0
                              ? "font-semibold"
                              : b.heading && li === 0
                                ? "font-medium text-gray-900"
                                : ""
                          }>
                          {l}
                        </div>
                      ))}
                    </div>
                  ),
                )}
              </div>
              <div className="flex items-center justify-center gap-1 text-xs text-gray-500">
                <RefreshCw className="w-3 h-3" />
                Tự động cập nhật
              </div>
            </div>
          </div>
        </div>

        {sendError && (
          <div role="alert" className="mx-4 sm:mx-6 mt-3 flex gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <p className="min-w-0 break-words">{sendError}</p>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t">
          <p
            className={`text-xs flex items-center gap-1 min-w-0 ${blocked ? "text-red-600" : "text-gray-500"}`}>
            {(blocked || missing) && (
              <>
                {blocked ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Info className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{blocked || missing}</span>
              </>
            )}
          </p>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-full hover:bg-gray-50">
              Hủy
            </button>
            <button
              onClick={() => send.mutate()}
              disabled={!!missing || !!blocked || !target.data || send.isPending}
              className="px-5 py-2 text-sm font-medium text-white bg-brand rounded-xl hover:opacity-90 flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed">
              {send.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : edit ? (
                <Undo2 className="w-4 h-4" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {edit ? "Thu hồi & gửi tin mới" : "Gửi tin đặt xe"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
