"use client";

import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { useCategories } from "@/lib/hooks/useCategories";
import { useTrademarks } from "@/lib/hooks/useTrademarks";
import { useUnits } from "@/lib/hooks/useUnits";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { PromotionProductRef } from "@/lib/types/promotion";
import { PickedProduct, ProductPicker } from "./ProductPicker";

interface Props {
  label: string;
  /** Danh sách item (SP hoặc bộ lọc nhóm hàng) đang chọn */
  items: PromotionProductRef[];
  /** label hiển thị cho productId (map id -> "name (code)") */
  productLabels: Record<number, string>;
  onChange: (
    items: PromotionProductRef[],
    productLabels: Record<number, string>
  ) => void;
  /** Hiện ô nhập "trần SL tặng" cho từng dòng (chỉ dùng cho nhóm quà Y). */
  showRewardLimit?: boolean;
  /** Gợi ý thêm dưới tab "Nhóm hàng" (vd chỉ chỗ loại trừ SP khỏi nhóm). */
  categoryHint?: string;
}

/** Hook map tradeMarkId → tên thương hiệu (dùng chung cho nhãn bộ lọc). */
export function useTrademarkNames(): Record<number, string> {
  const { data } = useTrademarks({ silentForbidden: true });
  return useMemo(() => {
    const map: Record<number, string> = {};
    (data || []).forEach((t) => (map[t.id] = t.name));
    return map;
  }, [data]);
}

/**
 * Nhãn 1 dòng X/Y: SP cụ thể → "Tên (mã)"; bộ lọc → "Mứt · TH Lermao · ĐV Túi".
 */
export function describeProductRef(
  it: PromotionProductRef,
  productLabels: Record<number, string>,
  trademarkNames: Record<number, string>
): string {
  if (it.productId) return productLabels[it.productId] || `SP#${it.productId}`;
  const parts: string[] = [];
  if (it.categoryName) parts.push(it.categoryName);
  if (it.tradeMarkId)
    parts.push(`TH ${trademarkNames[it.tradeMarkId] || `#${it.tradeMarkId}`}`);
  if (it.unitName) parts.push(`ĐV ${it.unitName}`);
  return `🏷 ${parts.join(" · ") || "(trống)"}`;
}

const sameFilter = (a: PromotionProductRef, b: PromotionProductRef) =>
  !a.productId &&
  !b.productId &&
  (a.categoryName || "") === (b.categoryName || "") &&
  (a.tradeMarkId || 0) === (b.tradeMarkId || 0) &&
  (a.unitName || "").toLowerCase() === (b.unitName || "").toLowerCase();

/**
 * Chọn nhiều sản phẩm cụ thể HOẶC nhiều bộ lọc nhóm hàng cho X / Y.
 * Bộ lọc = nhóm hàng (1 trong 3 cấp) + thương hiệu + đơn vị cơ bản ("dạng đóng
 * gói"), các tiêu chí được chọn kết hợp AND; nhiều dòng thì OR.
 */
export function MultiProductPicker({
  label,
  items,
  productLabels,
  onChange,
  showRewardLimit = false,
  categoryHint,
}: Props) {
  const [mode, setMode] = useState<"product" | "category">("product");
  const [draftCategory, setDraftCategory] = useState("");
  const [draftTrademark, setDraftTrademark] = useState("");
  const [draftUnit, setDraftUnit] = useState("");

  const { data: parent } = useCategories("parent");
  const { data: middle } = useCategories("middle");
  const { data: child } = useCategories("child");
  const { data: trademarks } = useTrademarks({ silentForbidden: true });
  const { data: units } = useUnits();
  const trademarkNames = useTrademarkNames();

  const categoryOptions = useMemo(() => {
    const names = [...(parent || []), ...(middle || []), ...(child || [])].map(
      (c) => c.name
    );
    return [...new Set(names)].map((name) => ({ value: name, label: name }));
  }, [parent, middle, child]);
  const trademarkOptions = useMemo(
    () =>
      (trademarks || []).map((t) => ({ value: String(t.id), label: t.name })),
    [trademarks]
  );
  const unitOptions = useMemo(
    () => (units || []).map((u) => ({ value: u.name, label: u.name })),
    [units]
  );

  const selectedProductIds = useMemo(
    () =>
      items
        .map((it) => it.productId)
        .filter((id): id is number => !!id),
    [items]
  );

  /** Tick / bỏ tick 1 hoặc nhiều SP trong danh sách tìm kiếm. */
  const toggleProducts = (products: PickedProduct[], selected: boolean) => {
    if (selected) {
      const have = new Set(selectedProductIds);
      const add = products.filter((p) => !have.has(p.id));
      if (add.length === 0) return;
      const labels = { ...productLabels };
      add.forEach((p) => (labels[p.id] = `${p.name} (${p.code})`));
      onChange([...items, ...add.map((p) => ({ productId: p.id }))], labels);
    } else {
      const drop = new Set(products.map((p) => p.id));
      onChange(
        items.filter((it) => !it.productId || !drop.has(it.productId)),
        productLabels
      );
    }
  };

  const canAddFilter = !!(draftCategory || draftTrademark || draftUnit);
  const addFilter = () => {
    if (!canAddFilter) return;
    const ref: PromotionProductRef = {
      categoryName: draftCategory || null,
      tradeMarkId: draftTrademark ? Number(draftTrademark) : null,
      unitName: draftUnit || null,
    };
    if (!items.some((it) => sameFilter(it, ref))) {
      onChange([...items, ref], productLabels);
    }
    setDraftCategory("");
    setDraftTrademark("");
    setDraftUnit("");
  };

  const removeAt = (idx: number) => {
    onChange(
      items.filter((_, i) => i !== idx),
      productLabels
    );
  };

  const setLimitAt = (idx: number, value: string) => {
    const rewardLimit = value === "" ? null : Number(value);
    onChange(
      items.map((it, i) => (i === idx ? { ...it, rewardLimit } : it)),
      productLabels
    );
  };

  const labelOf = (it: PromotionProductRef) =>
    describeProductRef(it, productLabels, trademarkNames);

  return (
    <div className="space-y-2">
      <label className="text-xs text-gray-500">{label}</label>

      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => setMode("product")}
          className={`rounded px-3 py-1 text-xs ${
            mode === "product" ? "bg-brand text-white" : "bg-gray-100"
          }`}>
          Sản phẩm
        </button>
        <button
          type="button"
          onClick={() => setMode("category")}
          className={`rounded px-3 py-1 text-xs ${
            mode === "category" ? "bg-brand text-white" : "bg-gray-100"
          }`}>
          Nhóm hàng
        </button>
      </div>

      {mode === "product" ? (
        <ProductPicker
          multiple
          selectedIds={selectedProductIds}
          onToggleMany={toggleProducts}
          placeholder="Tìm theo tên / mã rồi tick chọn nhiều sản phẩm..."
        />
      ) : (
        <div className="space-y-1.5">
          <div className="grid grid-cols-3 gap-2">
            <FilterSearchableSelect
              size="form"
              options={categoryOptions}
              value={draftCategory}
              onChange={setDraftCategory}
              placeholder="Nhóm hàng"
            />
            <FilterSearchableSelect
              size="form"
              options={trademarkOptions}
              value={draftTrademark}
              onChange={setDraftTrademark}
              placeholder="Thương hiệu"
            />
            <FilterSearchableSelect
              size="form"
              options={unitOptions}
              value={draftUnit}
              onChange={setDraftUnit}
              placeholder="Đơn vị (dạng đóng gói)"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-gray-400">
              SP phải khớp mọi tiêu chí đã chọn trong 1 dòng; nhiều dòng thì
              khớp dòng nào cũng được.
              {categoryHint && <> {categoryHint}</>}
            </p>
            <button
              type="button"
              onClick={addFilter}
              disabled={!canAddFilter}
              className="flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40">
              <Plus className="h-3.5 w-3.5" />
              Thêm
            </button>
          </div>
        </div>
      )}

      {items.length > 0 &&
        (showRewardLimit ? (
          <div className="space-y-1.5">
            {items.map((it, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded border border-gray-200 bg-gray-50 px-2 py-1.5 text-xs">
                <span className="flex-1 truncate">{labelOf(it)}</span>
                <span className="text-gray-400">Trần SL:</span>
                <input
                  type="number"
                  min={0}
                  className="w-20 rounded border border-gray-300 px-2 py-1 text-xs"
                  placeholder="∞"
                  value={it.rewardLimit ?? ""}
                  onChange={(e) => setLimitAt(idx, e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  className="text-gray-400 hover:text-red-500">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            <p className="text-[11px] text-gray-400">
              Trần SL = số quà tối đa được tặng cho dòng này trong suốt chương
              trình (để trống = không giới hạn riêng).
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {items.map((it, idx) => (
              <span
                key={idx}
                className="flex items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-xs">
                {labelOf(it)}
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  className="text-gray-400 hover:text-red-500">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ))}
    </div>
  );
}
