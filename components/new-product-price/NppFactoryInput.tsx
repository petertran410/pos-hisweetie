"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { FactoryForm } from "@/components/factories/FactoryForm";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { useCan } from "@/lib/hooks/useCan";
import { useAddNppFactory } from "@/lib/hooks/useNewProductPrice";
import { isDomestic } from "@/lib/new-product-price/constants";
import type {
  NppReference,
  NppTicketDetail,
} from "@/lib/types/new-product-price";

/**
 * Ô chọn nhà máy ở bước Thu Mua. Người có quyền tạo nhà máy (factories:create)
 * thêm được nhà máy mới ngay trong danh sách; tạo xong tự chọn vào phiếu.
 */
export function NppFactoryInput({
  get,
  set,
  ticket,
  reference,
}: {
  get: (key: string) => unknown;
  set: (key: string, value: unknown) => void;
  ticket?: NppTicketDetail | null;
  reference?: NppReference;
}) {
  const canCreate = useCan("factories", "create");
  const addFactory = useAddNppFactory();
  // null = đang đóng; chuỗi = tên điền sẵn (chữ đang tìm)
  const [newName, setNewName] = useState<string | null>(null);

  const v = get("factoryId");
  const supplierId = (get("supplierId") as number | null) ?? null;
  const domestic = isDomestic(get("middleName") as string | null);
  const factories = reference?.factories ?? [];
  // Có NCC → chỉ hiện nhà máy của NCC đó (và nhà máy chưa gắn NCC)
  const list = factories.filter(
    (m) => !supplierId || !m.supplierId || m.supplierId === supplierId,
  );
  const choose = (id: number | null, facSupplierId?: number | null) => {
    set("factoryId", id);
    if (facSupplierId) set("supplierId", facSupplierId);
  };

  return (
    <>
      <SearchableSelect
        variant="form"
        clearable
        options={list.map((m) => ({
          value: String(m.id),
          label: [m.name, m.code && `(${m.code})`, m.currency]
            .filter(Boolean)
            .join(" · "),
        }))}
        value={v ? String(v) : ""}
        onChange={(x) => {
          const id = x ? Number(x) : null;
          choose(id, factories.find((m) => m.id === id)?.supplierId);
        }}
        placeholder={
          ticket?.supplierFactory && !ticket.factoryId
            ? `${ticket.supplierFactory} (từ Lark — chọn lại)`
            : "Chọn nhà máy"
        }
        footer={
          canCreate
            ? ({ search, close }) => (
                <button
                  type="button"
                  onClick={() => {
                    setNewName(search);
                    close();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-brand hover:bg-brand-soft">
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {search ? `Thêm nhà máy "${search}"` : "Thêm nhà máy mới"}
                  </span>
                </button>
              )
            : undefined
        }
      />
      {newName !== null && (
        <FactoryForm
          mode="create"
          suppliers={reference?.suppliers ?? []}
          defaults={{
            name: newName,
            supplierId: supplierId ?? undefined,
            // Giống tỉ giá gợi ý trên phiếu: nội địa → VND, còn lại → CNY
            country: domestic ? "VN" : "CN",
            currency: domestic ? "VND" : "CNY",
          }}
          onSaved={(factory) => {
            // Bỏ tick "Đang hoạt động" → không dùng được trên phiếu
            if (!factory.isActive) return;
            addFactory(factory);
            choose(factory.id, factory.supplierId);
          }}
          onClose={() => setNewName(null)}
        />
      )}
    </>
  );
}
