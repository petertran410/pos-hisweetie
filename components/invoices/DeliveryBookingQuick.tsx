"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Loader2, ScanLine, Search, X } from "lucide-react";
import { useBranchStore } from "@/lib/store/branch";
import { invoicesApi, type DeliveryBookingCandidate } from "@/lib/api/invoices";
import { DocumentScanner } from "@/components/shared/DocumentScanner";
import { DeliveryBookingModal } from "./DeliveryBookingModal";

/**
 * Đặt xe giao hàng nhanh (mobile, mở từ menu): chọn hóa đơn trong danh sách hoặc
 * quét QR trên phiếu giao hàng → soạn & gửi tin bằng modal Đặt xe giao hàng.
 * Thứ tự chọn / quét = thứ tự giao (Người nhận 1, 2…).
 */

// Nhãn trạng thái các hóa đơn còn cần giao (backend chỉ trả 3 trạng thái này)
const STATUS_CHIP: Record<number, { label: string; cls: string }> = {
  3: { label: "Đang xử lý", cls: "bg-sky-100 text-sky-800" },
  5: { label: "Đóng hàng", cls: "bg-amber-100 text-amber-800" },
  6: { label: "Đang giao hàng", cls: "bg-blue-100 text-blue-800" },
};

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

interface Picked {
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

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Backend chỉ trả hóa đơn Đang xử lý / Đóng hàng / Đang giao hàng của chi nhánh được phép;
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
  const invoices = list.data ?? [];

  const toggle = (inv: DeliveryBookingCandidate) =>
    setPicked((p) =>
      p.some((x) => x.id === inv.id)
        ? p.filter((x) => x.id !== inv.id)
        : [...p, { id: inv.id, code: inv.code, customerName: inv.customer?.name ?? "" }],
    );

  // Bước soạn: tải dữ liệu soạn tin của các hóa đơn đã chọn (đúng thứ tự chọn)
  const ids = picked.map((p) => p.id);
  const docs = useQuery({
    queryKey: ["delivery-booking-docs", ids],
    queryFn: () => invoicesApi.getDeliveryBookingDocs(ids),
    enabled: step === "compose" && ids.length > 0,
    staleTime: 0,
  });
  const failed = docs.error as Error | null;

  if (step === "compose" && docs.data?.length) {
    return (
      <DeliveryBookingModal
        invoices={docs.data}
        onClose={onClose}
        onBack={() => setStep("pick")}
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
            Bước 1/2 · Chọn hóa đơn cần giao{branch?.name ? ` · ${branch.name}` : ""}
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
            placeholder="Tìm mã hóa đơn, khách hàng…"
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
        <p className="text-xs text-gray-500">
          Hóa đơn Đang xử lý, Đóng hàng, Đang giao hàng · thứ tự chọn = thứ tự giao
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {list.isLoading ? (
          <div className="py-10 flex justify-center text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : invoices.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-400">Không có hóa đơn nào</p>
        ) : (
          invoices.map((inv) => {
            const order = picked.findIndex((p) => p.id === inv.id) + 1;
            const st = STATUS_CHIP[inv.status];
            const d = inv.delivery;
            const viaCarrier = inv.deliveryMode === "carrier" && inv.deliveryCarrier;
            const kg = formatKg(d?.weight);
            return (
              <button
                key={inv.id}
                type="button"
                onClick={() => toggle(inv)}
                aria-pressed={order > 0}
                className={`w-full text-left flex gap-3 rounded-xl border bg-white px-3.5 py-3 ${
                  order > 0 ? "border-brand ring-1 ring-brand" : "border-gray-200"
                }`}>
                <span
                  className={`mt-0.5 w-6 h-6 rounded-md border-2 flex items-center justify-center text-xs font-bold shrink-0 ${
                    order > 0 ? "bg-brand border-brand text-white" : "border-gray-300"
                  }`}>
                  {order > 0 ? order : ""}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-brand">{inv.code}</span>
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
                </span>
              </button>
            );
          })
        )}
      </div>

      <footer className="bg-white border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-gray-900">
            {picked.length ? `Đã chọn ${picked.length} hóa đơn` : "Chưa chọn hóa đơn"}
          </div>
          <div className="text-xs text-gray-500 truncate">
            {failed
              ? failed.message || "Không tải được hóa đơn"
              : picked.map((p) => p.code).join(" → ")}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setStep("compose")}
          disabled={!picked.length || (step === "compose" && !failed)}
          className="h-12 px-5 rounded-xl bg-brand text-white font-semibold flex items-center gap-1.5 disabled:opacity-50">
          {step === "compose" && !failed ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : null}
          Tiếp tục
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>

      {scanning && (
        <DocumentScanner
          branchId={branchId}
          documentType="invoice"
          packingType="delivery-booking"
          selectedIds={picked.map((p) => p.id)}
          title="Quét QR phiếu giao hàng"
          closeLabel={picked.length ? `Xong · ${picked.length} hóa đơn` : "Đóng"}
          onDocument={(doc) => {
            setPicked((p) =>
              p.some((x) => x.id === doc.id)
                ? p
                : [...p, { id: doc.id, code: doc.code, customerName: doc.customer?.name ?? "" }],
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
