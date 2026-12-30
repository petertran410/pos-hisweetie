"use client";

import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { FactoryQuickFormModal } from "@/components/factories/FactoryQuickFormModal";
import { useCreateFactoryProduct } from "@/lib/hooks/useFactoryProducts";
import type { Factory } from "@/lib/api/factories";

interface AttachFactoryCellProps {
  productId: number;
  supplierId: number;
  /** Nhà máy đang hoạt động của NCC trên phiếu. */
  supplierFactories: Factory[];
  /** Gọi sau khi đã lưu gắn nhà máy vào sản phẩm. */
  onAttached: (factoryId: number) => void;
}

/**
 * Gắn nhà máy cho sản phẩm ngay tại dòng phiếu đặt hàng nhập.
 *
 * Chọn xong là lưu luôn vào sản phẩm (vai trò nhà máy chính), không chờ lưu
 * phiếu — các phiếu sau của cùng NCC không phải gắn lại.
 */
export function AttachFactoryCell({
  productId,
  supplierId,
  supplierFactories,
  onAttached,
}: AttachFactoryCellProps) {
  const attachFactory = useCreateFactoryProduct();
  const [creatingFactory, setCreatingFactory] = useState(false);

  const attach = (factoryId: number) =>
    attachFactory.mutate(
      { factoryId, productId, role: "primary" },
      { onSuccess: () => onAttached(factoryId) }
    );

  if (attachFactory.isPending) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang gắn...
      </span>
    );
  }

  return (
    <>
      {supplierFactories.length > 0 ? (
        <SearchableSelect
          size="sm"
          value=""
          options={supplierFactories.map((factory) => ({
            value: String(factory.id),
            label: factory.code
              ? `${factory.code} — ${factory.name}`
              : factory.name,
          }))}
          onChange={(value) => value && attach(Number(value))}
          placeholder="Gắn nhà máy"
          searchPlaceholder="Tìm nhà máy..."
          footer={({ close }) => (
            <button
              type="button"
              onClick={() => {
                close();
                setCreatingFactory(true);
              }}
              className="w-full flex items-center justify-center gap-1.5 text-brand text-sm font-medium hover:underline">
              <Plus className="w-4 h-4" /> Thêm nhà máy mới
            </button>
          )}
        />
      ) : (
        <div className="text-xs">
          <div className="text-amber-600">NCC chưa có nhà máy</div>
          <button
            type="button"
            onClick={() => setCreatingFactory(true)}
            className="mt-0.5 inline-flex items-center gap-1 text-brand hover:underline">
            <Plus className="w-3.5 h-3.5" /> Thêm nhà máy
          </button>
        </div>
      )}

      {creatingFactory && (
        <FactoryQuickFormModal
          defaultSupplierId={supplierId}
          onSaved={(factory) => attach(factory.id)}
          onClose={() => setCreatingFactory(false)}
        />
      )}
    </>
  );
}
