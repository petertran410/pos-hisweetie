"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, Search, Star, Truck, X } from "lucide-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { carriersApi } from "@/lib/api/carriers";
import { CarrierFormModal } from "@/components/carriers/CarrierFormModal";
import { usePermission } from "@/lib/hooks/usePermissions";
import type { Carrier } from "@/lib/types/carrier";
import {
  addCarrierLink,
  removeCarrierLink,
  setDefaultCarrier,
  type CustomerCarrierLink,
} from "@/lib/carriers/deliveryChoice";

/**
 * Ô "Chành xe" của form khách hàng: gắn 0 / 1 / nhiều chành, ★ = chành mặc định (gợi ý điểm giao khi lập đơn /
 * hoá đơn). Chành đầu tiên tự là ★; gỡ chành ★ thì ★ chuyển sang chành còn lại đầu tiên.
 */
export function CustomerCarriersField({
  value,
  onChange,
}: {
  value: CustomerCarrierLink[];
  onChange: (v: CustomerCarrierLink[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  // Tạo chành mới ngay tại đây (tên điền sẵn từ ô tìm) → lưu xong gắn luôn vào khách
  const [creating, setCreating] = useState<string | null>(null);
  const canCreate = usePermission("customers", "create");
  const boxRef = useRef<HTMLDivElement>(null);

  // Gõ xong 300ms mới tìm
  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Chỉ tải khi mở danh sách (form khách mở thường xuyên). Mọi chi nhánh: khách có thể mua ở nhiều kho,
  // khi lập đơn chỉ chành cùng chi nhánh với đơn mới được chọn.
  const params = { search: search || undefined, page: 1, pageSize: 30 };
  const q = useQuery({
    queryKey: ["carriers", params],
    queryFn: () => carriersApi.list(params),
    enabled: open,
    placeholderData: keepPreviousData,
  });
  const picked = new Set(value.map((c) => c.id));
  const list = (q.data?.data ?? []).filter((c) => !picked.has(c.id));
  const link = (c: Carrier) => {
    onChange(
      addCarrierLink(value, {
        id: c.id,
        code: c.code,
        name: c.name,
        destinationArea: c.destinationArea,
        yard: c.yard,
        pickupAddress: c.pickupAddress,
        branchId: c.branchId,
      }),
    );
    setOpen(false);
    setText("");
  };

  return (
    <div className="space-y-1.5" ref={boxRef}>
      {value.map((c) => (
        <div key={c.id} className="flex items-center gap-2 rounded-lg border bg-white px-2 py-1.5 text-sm">
          <button
            type="button"
            onClick={() => onChange(setDefaultCarrier(value, c.id))}
            className={`rounded p-1 ${c.isDefault ? "text-amber-500" : "text-gray-300 hover:text-amber-400"}`}
            title={c.isDefault ? "Chành mặc định" : "Đặt làm chành mặc định"}
            aria-label={c.isDefault ? `${c.name}: chành mặc định` : `Đặt ${c.name} làm chành mặc định`}
            aria-pressed={c.isDefault}>
            <Star className="h-4 w-4" fill={c.isDefault ? "currentColor" : "none"} />
          </button>
          <span className="min-w-0 flex-1 truncate text-gray-900" title={[c.yard, c.pickupAddress].filter(Boolean).join(" · ")}>
            <span className="font-medium">{c.code}</span> · {c.name}
            {c.destinationArea ? <span className="text-gray-500"> → {c.destinationArea}</span> : null}
            {c.yard ? <span className="text-gray-500"> · {c.yard}</span> : null}
          </span>
          <button
            type="button"
            onClick={() => onChange(removeCarrierLink(value, c.id))}
            className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label={`Gỡ chành ${c.name}`}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex h-[42px] w-full items-center gap-2 rounded-lg border border-dashed bg-white px-3 text-left text-sm text-gray-500 transition-colors hover:border-gray-400">
          {value.length ? <Plus className="h-4 w-4 shrink-0" /> : <Truck className="h-4 w-4 shrink-0 text-gray-400" />}
          <span className="flex-1">{value.length ? "Thêm chành" : "Chưa gắn chành — bấm để gắn"}</span>
        </button>
        {open && (
          <div className="absolute z-50 mt-1 w-full rounded-lg border bg-white shadow-lg">
            <div className="relative border-b p-2">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Tìm mã, tên chành, nơi đến…"
                className="h-9 w-full rounded-md border px-2 pl-8 text-sm outline-none focus:border-brand"
              />
            </div>
            <div className="max-h-[240px] overflow-y-auto py-1">
              {q.isLoading ? (
                <div className="flex items-center gap-2 px-3 py-2 text-sm text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Đang tải…
                </div>
              ) : q.error ? (
                <div className="px-3 py-2 text-sm text-red-600">{(q.error as Error).message}</div>
              ) : !list.length ? (
                <div className="px-3 py-2 text-sm text-gray-500">Không có chành nào</div>
              ) : (
                list.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => link(c)}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-50">
                    <span className="font-medium">{c.code}</span> · {c.name}
                    <span className="text-gray-500"> → {c.destinationArea}</span>
                    <span className="ml-1 text-xs text-gray-400">({c.branch?.name})</span>
                    {c.latitude == null && <span className="ml-1 text-xs text-amber-600">(chưa có toạ độ)</span>}
                    {c.pickupAddress && <span className="mt-0.5 block text-xs text-gray-500">{c.pickupAddress}</span>}
                  </button>
                ))
              )}
            </div>
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setCreating(text.trim());
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 border-t px-3 py-2 text-left text-sm font-medium text-brand hover:bg-gray-50">
                <Plus className="h-4 w-4 shrink-0" />
                <span className="truncate">{text.trim() ? `Thêm chành mới "${text.trim()}"` : "Thêm chành mới"}</span>
              </button>
            )}
          </div>
        )}
      </div>
      {creating !== null && (
        <CarrierFormModal
          carrier={null}
          initialName={creating}
          onSaved={link}
          onClose={() => setCreating(null)}
        />
      )}
    </div>
  );
}
