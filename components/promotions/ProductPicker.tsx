"use client";

import { useState, useEffect, useRef } from "react";
import { useProducts } from "@/lib/hooks/useProducts";
import { useBranchStore } from "@/lib/store/branch";
import { formatCurrency } from "@/lib/utils";
import { Search } from "lucide-react";

export interface PickedProduct {
  id: number;
  name: string;
  code: string;
  basePrice: number;
}

interface ProductPickerProps {
  value?: number | null;
  productLabel?: string;
  placeholder?: string;
  /** Chế độ 1 SP: chọn xong thì đóng danh sách. */
  onChange?: (product: PickedProduct | null) => void;
  /**
   * Chế độ chọn nhiều: mỗi dòng có ô tick, danh sách không đóng sau mỗi lần
   * bấm; có "Chọn tất cả kết quả" khi đang tìm. `selectedIds` = SP đang chọn,
   * `onToggleMany(sp, true/false)` thêm / bỏ 1 hoặc nhiều SP.
   */
  multiple?: boolean;
  selectedIds?: number[];
  onToggleMany?: (products: PickedProduct[], selected: boolean) => void;
}

const toPicked = (p: {
  id: number;
  name: string;
  code: string;
  basePrice?: number | string | null;
}): PickedProduct => ({
  id: p.id,
  name: p.name,
  code: p.code,
  basePrice: Number(p.basePrice) || 0,
});

/** Ô tìm + chọn sản phẩm (1 hoặc nhiều), dùng trong form khuyến mãi. */
export function ProductPicker({
  value,
  productLabel,
  placeholder = "Tìm sản phẩm theo tên / mã...",
  onChange,
  multiple = false,
  selectedIds = [],
  onToggleMany,
}: ProductPickerProps) {
  const { selectedBranch } = useBranchStore();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isFetching } = useProducts({
    search: debounced || undefined,
    limit: multiple ? 50 : 20,
    branchId: selectedBranch?.id,
  } as any);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const products = (data?.data || []) as any[];
  const selectedSet = new Set(selectedIds);
  const unselected = products.filter((p) => !selectedSet.has(p.id));
  // "Chọn tất cả" chỉ khi đang tìm — tránh lỡ tay chọn 50 SP bất kỳ.
  const canSelectAll = multiple && !!debounced.trim() && products.length > 0;

  const searchBox = (
    <div className="flex h-[42px] items-center gap-2 rounded-lg border bg-white px-3 transition-colors focus-within:border-brand focus-within:shadow-[0_0_0_3px_var(--dt-color-primary-ring)]">
      <Search className="h-4 w-4 shrink-0 text-gray-400" />
      <input
        className="w-full bg-transparent text-sm outline-none placeholder:text-gray-400"
        placeholder={placeholder}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
      />
    </div>
  );

  if (multiple) {
    return (
      <div className="relative" ref={ref}>
        {searchBox}
        {open && (
          <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
            {canSelectAll && (
              <button
                type="button"
                className="flex w-full items-center justify-between border-b bg-gray-50 px-3 py-2 text-left text-xs font-medium text-brand hover:bg-gray-100"
                onClick={() =>
                  unselected.length > 0
                    ? onToggleMany?.(unselected.map(toPicked), true)
                    : onToggleMany?.(products.map(toPicked), false)
                }>
                {unselected.length > 0
                  ? `Chọn tất cả ${products.length} kết quả`
                  : `Bỏ chọn ${products.length} kết quả`}
                {products.length >= 50 && (
                  <span className="font-normal text-gray-400">
                    tối đa 50 — gõ cụ thể hơn để thu hẹp
                  </span>
                )}
              </button>
            )}
            <div className="max-h-64 overflow-auto">
              {products.length === 0 ? (
                <div className="px-3 py-3 text-center text-xs text-gray-400">
                  {isFetching ? "Đang tìm..." : "Không tìm thấy sản phẩm"}
                </div>
              ) : (
                products.map((p) => {
                  const checked = selectedSet.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-gray-50 ${
                        checked ? "bg-brand-soft" : ""
                      }`}
                      onClick={() => onToggleMany?.([toPicked(p)], !checked)}>
                      <input
                        type="checkbox"
                        readOnly
                        tabIndex={-1}
                        checked={checked}
                        className="pointer-events-none h-4 w-4 shrink-0 rounded border-gray-300 accent-brand"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {p.name}
                        </span>
                        <span className="block text-xs text-gray-500">
                          {p.code} · {formatCurrency(Number(p.basePrice || 0))}đ
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-gray-500">
              <span>Đã chọn {selectedIds.length} sản phẩm</span>
              <button
                type="button"
                className="rounded px-2 py-1 font-medium text-brand hover:bg-gray-100"
                onClick={() => setOpen(false)}>
                Xong
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative" ref={ref}>
      {value && productLabel ? (
        <div className="flex h-[42px] items-center justify-between gap-2 rounded-lg border bg-white px-3 text-sm">
          <span className="truncate text-gray-900">{productLabel}</span>
          <button
            type="button"
            className="text-red-500 hover:underline"
            onClick={() => onChange?.(null)}
          >
            Bỏ chọn
          </button>
        </div>
      ) : (
        searchBox
      )}

      {open && !value && products.length > 0 && (
        <div className="absolute z-50 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg">
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-gray-50"
              onClick={() => {
                onChange?.(toPicked(p));
                setOpen(false);
                setSearch("");
              }}
            >
              <span className="font-medium">{p.name}</span>
              <span className="text-xs text-gray-500">
                {p.code} · {formatCurrency(Number(p.basePrice || 0))}đ
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
