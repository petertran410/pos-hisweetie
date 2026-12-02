"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Plus, Search, Star, Truck, X } from "lucide-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CarrierFormModal } from "@/components/carriers/CarrierFormModal";
import { carriersApi } from "@/lib/api/carriers";
import { confirmAction } from "@/lib/chat/confirm";
import { useEscapeClose } from "@/lib/hooks/useEscapeClose";
import { usePermission } from "@/lib/hooks/usePermissions";
import type {
  DeliveryTripDetail,
  DeliveryTripStop,
} from "@/lib/types/vehicleTracking";

/** "Tỉnh Đồng Tháp" / "Thành phố Cần Thơ" → "Đồng Tháp" / "Cần Thơ" (gợi ý tìm chành theo nơi đến) */
const provinceKeyword = (name: string | null) =>
  (name ?? "").replace(/^\s*(tỉnh|thành phố|tp\.?)\s+/i, "").trim();

type Option = {
  id: number;
  code: string;
  name: string;
  destinationArea: string;
  yard: string | null;
  pickupAddress: string | null;
  isDefault?: boolean;
};

/**
 * Gắn chành cho điểm giao ngoài khu vực (chuyến chưa xuất kho): chọn chành khách đã gắn (★ trước), tìm chành
 * cùng chi nhánh (ô tìm điền sẵn tỉnh), hoặc thêm chành mới. Chọn xong → `onPick` (gắn chành cho khách, chuyển
 * chứng từ sang giao chành, tính lại tuyến).
 */
export function AssignCarrierModal({
  trip,
  stop,
  pending,
  onPick,
  onClose,
}: {
  trip: DeliveryTripDetail;
  stop: DeliveryTripStop;
  pending: boolean;
  onPick: (carrierId: number) => void;
  onClose: () => void;
}) {
  const [creating, setCreating] = useState(false);
  useEscapeClose(onClose, !creating);
  const canCreate = usePermission("carriers", "create");
  const keyword = provinceKeyword(stop.province);
  const [text, setText] = useState(keyword);
  const [search, setSearch] = useState(keyword);
  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const params = {
    search: search || undefined,
    branchId: trip.branchId,
    page: 1,
    pageSize: 20,
  };
  const q = useQuery({
    queryKey: ["carriers", params],
    queryFn: () => carriersApi.list(params),
    placeholderData: keepPreviousData,
  });
  const linked = stop.customerCarriers ?? [];
  const linkedIds = new Set(linked.map((c) => c.id));
  const others = (q.data?.data ?? []).filter((c) => !linkedIds.has(c.id));
  const docs = [...stop.invoices, ...stop.consignments].map((d) => d.code);
  const customers = stop.customers?.length
    ? stop.customers.map((c) => c.name).join(", ")
    : stop.name;

  const pick = async (c: Option) => {
    if (
      await confirmAction(
        `Giao "${customers}" qua chành ${c.code} · ${c.name}? ${docs.join(", ")} sẽ chuyển sang giao chành và tuyến được tính lại.`,
      )
    )
      onPick(c.id);
  };

  const row = (c: Option) => (
    <button
      key={c.id}
      type="button"
      disabled={pending}
      onClick={() => void pick(c)}
      className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-50 disabled:opacity-50"
    >
      {c.isDefault && (
        <Star
          className="mr-1 inline h-3.5 w-3.5 text-amber-500"
          fill="currentColor"
          aria-label="Chành mặc định của khách"
        />
      )}
      <span className="font-medium">{c.code}</span> · {c.name}
      <span className="text-gray-500"> → {c.destinationArea}</span>
      {(c.yard || c.pickupAddress) && (
        <span className="mt-0.5 block text-xs text-gray-500">
          {[c.yard, c.pickupAddress].filter(Boolean).join(" · ")}
        </span>
      )}
    </button>
  );

  return (
    <>
      {createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={onClose}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Gắn chành cho điểm giao"
            className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-lg bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b px-5 py-3">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Truck className="h-4 w-4 shrink-0" /> Gắn chành cho điểm giao
                </h2>
                <p className="mt-0.5 text-[13px] text-gray-600">
                  {customers}
                  {stop.province ? ` · ${stop.province}` : ""} — ngoài khu vực
                  giao tận nơi của kho. Chọn chành: {docs.join(", ")} chuyển
                  sang giao chành, khách được gắn thêm chành này, tuyến được
                  tính lại.
                </p>
              </div>
              <button
                onClick={onClose}
                aria-label="Đóng"
                className="rounded p-1.5 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-2">
              {linked.length > 0 && (
                <div className="pb-2">
                  <div className="px-3 pb-1 text-[12px] font-medium uppercase text-gray-500">
                    Chành của khách
                  </div>
                  {linked.map(row)}
                </div>
              )}
              <div className="relative border-y px-3 py-2">
                <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  autoFocus
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Tìm mã, tên chành, nơi đến…"
                  className="h-9 w-full rounded-md border px-2 pl-8 text-sm outline-none focus:border-brand"
                  aria-label="Tìm chành xe"
                />
              </div>
              {q.isLoading ? (
                <div className="flex items-center gap-2 px-3 py-2 text-sm text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Đang tải…
                </div>
              ) : q.error ? (
                <div className="px-3 py-2 text-sm text-red-600">
                  {(q.error as Error).message}
                </div>
              ) : !others.length ? (
                <div className="px-3 py-2 text-sm text-gray-500">
                  Không có chành nào{search ? ` khớp "${search}"` : ""}
                </div>
              ) : (
                others.map(row)
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t px-5 py-3">
              {canCreate ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setCreating(true)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" /> Thêm chành mới
                </button>
              ) : (
                <span />
              )}
              {pending && (
                <span className="inline-flex items-center gap-1.5 text-sm text-gray-600">
                  <Loader2 className="h-4 w-4 animate-spin" /> Đang tính lại
                  tuyến…
                </span>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
      {/* Ngoài khung overlay: click nền modal chành không lan (cây React) tới nền modal này */}
      {creating && (
        <CarrierFormModal
          carrier={null}
          initialName={
            text.trim() && text.trim() !== keyword ? text.trim() : ""
          }
          initialDestinationArea={keyword}
          initialBranchId={trip.branchId}
          onSaved={(saved) => onPick(saved.id)}
          onClose={() => setCreating(false)}
        />
      )}
    </>
  );
}
