"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Loader2, ScanLine, Search, Truck, X } from "lucide-react";
import { useBranchStore } from "@/lib/store/branch";
import {
  invoicesApi,
  type ActiveDeliveryBooking,
  type DeliveryBookingCandidate,
} from "@/lib/api/invoices";
import { DocumentScanner } from "@/components/shared/DocumentScanner";
import { DeliveryBookingModal, type DeliveryBookingEdit } from "./DeliveryBookingModal";
import { BookedMessageSheet } from "./BookedMessageSheet";

/**
 * Đặt xe giao hàng nhanh (mobile, mở từ menu): chọn hóa đơn trong danh sách hoặc
 * quét QR trên phiếu giao hàng → soạn & gửi tin bằng modal Đặt xe giao hàng.
 * Thứ tự chọn / quét = thứ tự giao (Người nhận 1, 2…).
 */

// Nhãn trạng thái chứng từ còn cần giao (backend chỉ trả 3 trạng thái mỗi loại)
const STATUS_CHIP: Record<DocKind, Record<number, { label: string; cls: string }>> = {
  invoice: {
    3: { label: "Đang xử lý", cls: "bg-sky-100 text-sky-800" },
    5: { label: "Đóng hàng", cls: "bg-amber-100 text-amber-800" },
    6: { label: "Đang giao hàng", cls: "bg-blue-100 text-blue-800" },
  },
  consignment: {
    2: { label: "Đã xác nhận", cls: "bg-sky-100 text-sky-800" },
    3: { label: "Đã đóng hàng", cls: "bg-amber-100 text-amber-800" },
    4: { label: "Đang giao", cls: "bg-blue-100 text-blue-800" },
  },
};

type DocKind = DeliveryBookingCandidate["kind"];
// Hóa đơn và phiếu ký gửi có thể trùng id → khoá theo loại + id
const keyOf = (d: { kind: DocKind; id: number }) => `${d.kind}:${d.id}`;

const DATE_PRESETS = [
  { key: "today", label: "Hôm nay", days: 0 },
  { key: "yesterday", label: "Hôm qua", days: 1 },
  { key: "week", label: "7 ngày", days: 7 },
] as const;
type DatePreset = (typeof DATE_PRESETS)[number]["key"];

const dayStart = (offset: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - offset);
  return d;
};

// "Hôm qua": cả ngày hôm qua; "7 ngày": 7 ngày gần nhất tới giờ
const dateRange = (preset: DatePreset) => {
  if (preset === "yesterday")
    return { from: dayStart(1), to: new Date(dayStart(0).getTime() - 1) };
  return { from: dayStart(preset === "week" ? 6 : 0), to: new Date() };
};

const formatKg = (w: unknown) => {
  const kg = (Number(w) || 0) / 1000;
  return kg > 0 ? `${String(Math.round(kg * 10) / 10).replace(".", ",")} kg` : "";
};

const FILTERS = [
  { key: "all", label: "Tất cả" },
  { key: "todo", label: "Chưa đặt xe" },
  { key: "booked", label: "Đã đặt xe" },
] as const;
type BookingFilter = (typeof FILTERS)[number]["key"];

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

/** Chứng từ đã đặt xe đang mở xem tin (chọn từ danh sách hoặc quét QR). */
interface BookedRef {
  kind: DocKind;
  id: number;
  code: string;
  booking: ActiveDeliveryBooking;
}

interface Picked {
  kind: DocKind;
  id: number;
  code: string;
  customerName: string;
}

export function DeliveryBookingQuick({ onClose }: { onClose: () => void }) {
  const branch = useBranchStore((s) => s.selectedBranch);
  const branchId = branch?.id ?? 0;
  const [step, setStep] = useState<"pick" | "compose">("pick");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scannedNote, setScannedNote] = useState<string[]>([]);
  const [preset, setPreset] = useState<DatePreset>("today");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState<BookingFilter>("all");
  const [booked, setBooked] = useState<BookedRef | null>(null);
  // Sửa tin đã gửi: soạn lại cho đúng các chứng từ của tin cũ
  const [editing, setEditing] = useState<{ edit: DeliveryBookingEdit; docs: Picked[] } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Backend chỉ trả hóa đơn / phiếu ký gửi còn cần giao của chi nhánh đang chọn (được phép);
  // đang tìm theo mã / tên → không giới hạn ngày
  const params = useMemo(() => {
    const { from, to } = dateRange(preset);
    return debounced
      ? { branchId, search: debounced }
      : { branchId, from: from.toISOString(), to: to.toISOString() };
  }, [branchId, preset, debounced]);
  const list = useQuery({
    queryKey: ["delivery-booking-candidates", params],
    queryFn: () => invoicesApi.getDeliveryBookingCandidates(params),
    enabled: step === "pick" && branchId > 0,
  });
  const all = list.data ?? [];
  const isBooked = (inv: DeliveryBookingCandidate) => !!inv.deliveryBooking;
  const countOf = (k: BookingFilter) =>
    k === "all" ? all.length : all.filter((i) => isBooked(i) === (k === "booked")).length;
  const invoices = filter === "all" ? all : all.filter((i) => isBooked(i) === (filter === "booked"));

  const toggle = (inv: DeliveryBookingCandidate) =>
    setPicked((p) =>
      p.some((x) => keyOf(x) === keyOf(inv))
        ? p.filter((x) => keyOf(x) !== keyOf(inv))
        : [...p, { kind: inv.kind, id: inv.id, code: inv.code, customerName: inv.customer?.name ?? "" }],
    );

  // Bước soạn: tải dữ liệu soạn tin của chứng từ đã chọn (đúng thứ tự chọn), hoặc của tin đang sửa
  const chosen = editing ? editing.docs : picked;
  const docs = useQuery({
    queryKey: ["delivery-booking-docs", chosen.map(keyOf)],
    queryFn: async () => {
      const rows = await invoicesApi.getDeliveryBookingDocs(
        chosen.filter((d) => d.kind === "invoice").map((d) => d.id),
        chosen.filter((d) => d.kind === "consignment").map((d) => d.id),
      );
      // Thứ tự chọn = thứ tự giao (Người nhận 1, 2…)
      return chosen.flatMap((c) => rows.filter((r) => keyOf(r) === keyOf(c)));
    },
    enabled: step === "compose" && chosen.length > 0,
    staleTime: 0,
  });
  const failed = docs.error as Error | null;

  if (step === "compose" && docs.data?.length) {
    return (
      <DeliveryBookingModal
        key={editing ? `edit-${editing.edit.logId}` : "new"}
        invoices={docs.data}
        edit={editing?.edit}
        onClose={onClose}
        onBack={() => {
          setEditing(null);
          setStep("pick");
        }}
      />
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-50 bg-gray-50 flex flex-col">
      <header className="bg-white border-b px-2 py-2.5 flex items-center gap-1">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="w-11 h-11 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100">
          <X className="w-6 h-6" />
        </button>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-gray-900">Đặt xe giao hàng</h2>
          <p className="text-xs text-gray-500 truncate">
            Bước 1/2 · Chọn hóa đơn / ký gửi cần giao{branch?.name ? ` · ${branch.name}` : ""}
          </p>
        </div>
      </header>

      <div className="px-4 pt-3 space-y-3">
        <button
          type="button"
          onClick={() => {
            setScannedNote([]);
            setScanning(true);
          }}
          disabled={!branchId}
          className="w-full h-12 rounded-xl bg-brand text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
          <ScanLine className="w-5 h-5" />
          Quét QR phiếu giao hàng
        </button>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span className="flex-1 h-px bg-gray-200" />
          hoặc chọn từ danh sách
          <span className="flex-1 h-px bg-gray-200" />
        </div>
        <label className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 h-11 text-gray-400">
          <Search className="w-4 h-4" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã hóa đơn, ký gửi, khách hàng…"
            aria-label="Tìm hóa đơn"
            className="flex-1 bg-transparent outline-none text-base sm:text-sm text-gray-900"
          />
        </label>
        {!debounced && (
          <div className="flex gap-2">
            {DATE_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPreset(p.key)}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  preset === p.key
                    ? "border-brand bg-brand-soft text-brand font-medium"
                    : "border-gray-200 bg-white text-gray-700"
                }`}>
                {p.label}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-sm ${
                filter === f.key
                  ? "border-brand bg-brand-soft text-brand font-medium"
                  : "border-gray-200 bg-white text-gray-700"
              }`}>
              {f.label}
              {list.data ? ` (${countOf(f.key)})` : ""}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-500">
          Hóa đơn & phiếu ký gửi còn cần giao của {branch?.name ?? "chi nhánh đang chọn"} · thứ tự chọn
          = thứ tự giao
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {list.isLoading ? (
          <div className="py-10 flex justify-center text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : invoices.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-400">Không có hóa đơn, phiếu ký gửi nào</p>
        ) : (
          invoices.map((inv) => {
            const order = picked.findIndex((p) => keyOf(p) === keyOf(inv)) + 1;
            const st = STATUS_CHIP[inv.kind]?.[inv.status];
            const d = inv.delivery;
            const viaCarrier = inv.deliveryMode === "carrier" && inv.deliveryCarrier;
            const kg = formatKg(d?.weight);
            const bk = inv.deliveryBooking;
            return (
              <button
                key={keyOf(inv)}
                type="button"
                // Đã đặt xe: không chọn lại (tránh đặt trùng) → mở tin để xem, sửa, thu hồi
                onClick={() =>
                  bk ? setBooked({ kind: inv.kind, id: inv.id, code: inv.code, booking: bk }) : toggle(inv)
                }
                aria-pressed={bk ? undefined : order > 0}
                className={`w-full text-left flex gap-3 rounded-xl border bg-white px-3.5 py-3 ${
                  order > 0 ? "border-brand ring-1 ring-brand" : "border-gray-200"
                }`}>
                <span
                  aria-hidden="true"
                  className={`mt-0.5 w-6 h-6 rounded-md border-2 flex items-center justify-center text-xs font-bold shrink-0 ${
                    bk
                      ? "bg-emerald-100 border-emerald-200 text-emerald-700"
                      : order > 0
                        ? "bg-brand border-brand text-white"
                        : "border-gray-300"
                  }`}>
                  {bk ? "✓" : order > 0 ? order : ""}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-brand">{inv.code}</span>
                      {inv.kind === "consignment" && (
                        <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[11px] font-semibold text-purple-700">
                          Ký gửi
                        </span>
                      )}
                    </span>
                    {st && (
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}>
                        {st.label}
                      </span>
                    )}
                  </span>
                  <span className="block text-sm text-gray-900 truncate">
                    {inv.customer?.name ?? "Khách lẻ"}
                  </span>
                  <span className="block text-xs text-gray-500 truncate">
                    {viaCarrier ? (
                      <>
                        <span className="font-medium text-brand">Chành</span> ·{" "}
                        {inv.deliveryCarrier?.name}
                      </>
                    ) : (
                      d?.address || "Chưa có địa chỉ giao"
                    )}
                    {kg ? ` · ${kg}` : ""}
                  </span>
                  {bk && (
                    <span className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2 py-1.5 text-xs text-emerald-800">
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                      <b className="font-semibold">Đã đặt xe giao hàng</b>
                      <span>· {hhmm(bk.sentAt)}</span>
                      <span className="ml-auto font-semibold text-brand">Xem tin ›</span>
                    </span>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>

      <footer className="bg-white border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-gray-900">
            {picked.length ? `Đã chọn ${picked.length} chứng từ` : "Chưa chọn chứng từ"}
          </div>
          <div className="text-xs text-gray-500 truncate">
            {failed
              ? failed.message || "Không tải được hóa đơn"
              : picked.length
                ? picked.map((p) => p.code).join(" → ")
                : "Chứng từ đã đặt xe: chạm để xem, sửa hoặc thu hồi tin"}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setStep("compose");
          }}
          disabled={!picked.length || (step === "compose" && !failed)}
          className="h-12 px-5 rounded-xl bg-brand text-white font-semibold flex items-center gap-1.5 disabled:opacity-50">
          {step === "compose" && !failed ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : null}
          Tiếp tục
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>

      {booked && (
        <BookedMessageSheet
          docRef={booked.kind === "consignment" ? { consignmentId: booked.id } : { invoiceId: booked.id }}
          code={booked.code}
          booking={booked.booking}
          onClose={() => setBooked(null)}
          onRecalled={() => setBooked(null)}
          onEdit={(item) => {
            setBooked(null);
            setEditing({
              edit: { logId: item.id, sentAt: item.sentAt, userName: item.userName, text: item.text },
              docs: item.docs.length
                ? item.docs
                    .filter((d) => d.entityType !== "orders")
                    .map((d) => ({
                      kind: d.entityType === "consignments" ? ("consignment" as const) : ("invoice" as const),
                      id: d.id,
                      code: d.code,
                      customerName: "",
                    }))
                : [{ kind: booked.kind, id: booked.id, code: booked.code, customerName: "" }],
            });
            setStep("compose");
          }}
        />
      )}

      {scanning && (
        <DocumentScanner
          branchId={branchId}
          documentType="any"
          packingType="delivery-booking"
          selectedIds={picked.map(keyOf)}
          title="Quét QR phiếu giao hàng / ký gửi"
          closeLabel={picked.length ? `Xong · ${picked.length} chứng từ` : "Đóng"}
          onDocument={(doc) => {
            if (doc.deliveryBooking) {
              // Đã đặt xe: không chọn lại, đóng quét và mở tin đã gửi
              setScanning(false);
              setBooked({ kind: doc.kind, id: doc.id, code: doc.code, booking: doc.deliveryBooking });
              return false;
            }
            setPicked((p) =>
              p.some((x) => keyOf(x) === keyOf(doc))
                ? p
                : [...p, { kind: doc.kind, id: doc.id, code: doc.code, customerName: doc.customer?.name ?? "" }],
            );
            setScannedNote((n) => [...n, doc.code]);
          }}
          onClose={() => setScanning(false)}
          footer={
            scannedNote.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Vừa quét
                </div>
                {scannedNote.map((code) => {
                  const p = picked.find((x) => x.code === code);
                  return (
                    <div
                      key={code}
                      className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-gray-800">
                      <span className="font-semibold">{code}</span>
                      <span className="truncate text-gray-600">{p?.customerName}</span>
                    </div>
                  );
                })}
              </div>
            )
          }
        />
      )}
    </div>,
    document.body,
  );
}
