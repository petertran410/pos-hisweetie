"use client";

import { useRef, useState } from "react";
import { GripVertical, Trash2 } from "lucide-react";
import type { RecipeIngredientPayload } from "@/lib/api/recipes";
import { NumericInput } from "@/components/ui/NumericInput";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { RecipeProductPicker } from "@/components/recipes/RecipeProductPicker";
import { RecipeReferencePicker } from "@/components/recipes/RecipeReferencePicker";
import { ingredientLineCost, ingredientUnitCost, recipeMoney, totalIngredientCost } from "@/lib/recipes/cost";
import { INGREDIENT_UNITS, normalizeIngredientUnit, sourceUnit, totalIngredientQuantities } from "@/lib/recipes/units";

const SOURCE_OPTIONS = [
  { value: "PRODUCT", label: "Sản phẩm" },
  { value: "SEMI_FINISHED", label: "Bán thành phẩm" },
  { value: "CUSTOM", label: "Nguyên liệu ngoài" },
];
const UNIT_OPTIONS = INGREDIENT_UNITS.map((unit) => ({ value: unit, label: unit }));

const inputClass =
  "h-[42px] w-full rounded-lg border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-50 disabled:text-gray-500";

interface Props {
  rows: RecipeIngredientPayload[];
  errors?: Record<number, string>;
  editable: boolean;
  showCost: boolean;
  recipeId?: number;
  onUpdate: (index: number, patch: Partial<RecipeIngredientPayload>) => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
  onBlurRow: (index: number) => void;
}

/** Danh sách nguyên liệu: mỗi dòng 1 nguyên liệu, kéo tay nắm để đổi thứ tự. */
export function RecipeIngredientsEditor({ rows, errors, editable, showCost, recipeId, onUpdate, onRemove, onMove, onBlurRow }: Props) {
  const [dragging, setDragging] = useState<number | null>(null);
  const draggingRef = useRef<number | null>(null);

  const startDrag = (index: number, event: React.PointerEvent<HTMLButtonElement>) => {
    draggingRef.current = index;
    setDragging(index);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const drag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const from = draggingRef.current;
    if (from == null) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-ingredient-index]");
    const to = target ? Number(target.dataset.ingredientIndex) : NaN;
    if (!Number.isInteger(to) || to === from) return;
    onMove(from, to);
    draggingRef.current = to;
    setDragging(to);
  };
  const stopDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    draggingRef.current = null;
    setDragging(null);
  };

  if (!rows.length) return <p className="py-10 text-center text-sm text-gray-400">Chưa có nguyên liệu. Cần ít nhất một nguyên liệu để công khai.</p>;

  // Điện thoại: tên chiếm cả hàng, số lượng + đơn vị + giá xuống hàng dưới
  const columns = showCost
    ? "lg:grid-cols-[32px_184px_minmax(0,1fr)_96px_100px_110px_36px]"
    : "lg:grid-cols-[32px_184px_minmax(0,1fr)_96px_100px_36px]";

  return (
    <div>
      <div
        className={`hidden border-b pb-2 text-xs font-medium text-gray-500 lg:grid lg:gap-2 ${columns}`}>
        <span />
        <span>Nguồn</span>
        <span>Nguyên liệu</span>
        <span>Định lượng</span>
        <span>Đơn vị</span>
        {showCost && <span className="text-right">Giá vốn</span>}
      </div>
      {rows.map((row, index) => {
        const lockedUnit = sourceUnit(row);
        const error = errors?.[index];
        const unitCost = ingredientUnitCost(row);
        const unit = normalizeIngredientUnit(row.unit || row.customUnit);
        return (
          <div
            key={`${row.id || "new"}-${index}`}
            data-ingredient-index={index}
            className={`border-b py-3 ${dragging === index ? "bg-brand-soft" : ""}`}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) onBlurRow(index);
            }}>
            <div className={`grid grid-cols-[32px_minmax(0,1fr)_minmax(0,1fr)_36px] items-start gap-2 ${columns}`}>
              {editable ? (
                <button
                  type="button"
                  onPointerDown={(event) => startDrag(index, event)}
                  onPointerMove={drag}
                  onPointerUp={stopDrag}
                  onPointerCancel={stopDrag}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp" && index > 0) onMove(index, index - 1);
                    else if (event.key === "ArrowDown" && index < rows.length - 1) onMove(index, index + 1);
                    else return;
                    event.preventDefault();
                  }}
                  aria-label={`Đổi vị trí nguyên liệu ${index + 1}: kéo hoặc bấm mũi tên lên, xuống`}
                  title="Kéo để đổi vị trí"
                  className="flex h-[42px] touch-none cursor-grab items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 active:cursor-grabbing">
                  <GripVertical className="h-5 w-5" />
                </button>
              ) : (
                <span className="flex h-[42px] items-center justify-center text-sm text-gray-400">{index + 1}</span>
              )}
              <div className="col-span-2 lg:col-span-1">
                <SearchableSelect
                  variant="form"
                  disabled={!editable}
                  options={SOURCE_OPTIONS}
                  value={row.sourceType}
                  onChange={(value) => {
                    if (value === row.sourceType) return;
                    onUpdate(index, {
                      sourceType: value as RecipeIngredientPayload["sourceType"],
                      productId: undefined,
                      product: undefined,
                      recipeReferenceId: undefined,
                      recipeReference: undefined,
                      unitCostSnapshot: undefined,
                      customName: undefined,
                      unit: undefined,
                      customUnit: undefined,
                    });
                  }}
                />
              </div>
              {/* Trên điện thoại nút xóa nằm cạnh ô Nguồn; trên máy tính xuống cuối dòng */}
              {editable && (
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  aria-label={`Xóa nguyên liệu ${index + 1}`}
                  title="Xóa nguyên liệu"
                  className="flex h-[42px] items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 lg:order-last">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <div className="col-span-3 col-start-2 lg:col-span-1 lg:col-start-auto">
                {row.sourceType === "PRODUCT" && (
                  <RecipeProductPicker
                    disabled={!editable}
                    value={row.productId}
                    selectedProduct={row.product}
                    showCost={showCost}
                    onChange={(product) =>
                      onUpdate(index, {
                        productId: product?.id,
                        product,
                        unit: product ? sourceUnit({ ...row, product }) : undefined,
                      })
                    }
                  />
                )}
                {row.sourceType === "SEMI_FINISHED" && (
                  <RecipeReferencePicker
                    disabled={!editable}
                    excludeId={recipeId}
                    selected={row.recipeReference}
                    onChange={(recipe) => {
                      const recipeReference = recipe ? { ...recipe, type: "SEMI_FINISHED" as const, status: "PUBLISHED" as const } : undefined;
                      onUpdate(index, {
                        recipeReferenceId: recipe?.id,
                        recipeReference,
                        unitCostSnapshot: undefined,
                        unit: sourceUnit({ ...row, recipeReference }),
                      });
                    }}
                  />
                )}
                {row.sourceType === "CUSTOM" && (
                  <input
                    disabled={!editable}
                    value={row.customName || ""}
                    onChange={(event) => onUpdate(index, { customName: event.target.value })}
                    aria-label="Tên nguyên liệu"
                    placeholder="Tên nguyên liệu, ví dụ: Chanh vàng"
                    className={inputClass}
                  />
                )}
              </div>
              <div className="col-start-2 lg:col-start-auto" aria-label="Định lượng" role="group">
                <NumericInput
                  value={row.quantity}
                  onValueChange={(value) => onUpdate(index, { quantity: value })}
                  disabled={!editable}
                  className={`${inputClass} text-right tabular-nums`}
                />
              </div>
              <SearchableSelect
                variant="form"
                disabled={!editable || !!lockedUnit}
                options={UNIT_OPTIONS}
                value={unit}
                onChange={(value) => onUpdate(index, { unit: value, customUnit: row.sourceType === "CUSTOM" ? value : row.customUnit })}
              />
              {showCost && (
                <div className="col-span-3 col-start-2 flex items-baseline justify-end gap-2 text-right tabular-nums lg:col-span-1 lg:col-start-auto lg:h-[42px] lg:flex-col lg:items-end lg:justify-center lg:gap-0">
                  <span className="text-sm font-semibold text-gray-900">{recipeMoney(ingredientLineCost(row))}</span>
                  {unitCost != null && unitCost > 0 && (
                    <span className="text-xs text-gray-500">
                      {recipeMoney(unitCost)}/{unit}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-10 text-xs text-gray-600">
              <input
                disabled={!editable}
                value={row.note || ""}
                onChange={(event) => onUpdate(index, { note: event.target.value })}
                aria-label="Ghi chú nguyên liệu"
                placeholder={editable ? "Thêm ghi chú" : ""}
                className="h-8 min-w-40 flex-1 rounded border border-transparent bg-transparent px-2 hover:border-gray-200 focus:border-brand focus:outline-none"
              />
              {row.sourceType === "CUSTOM" && showCost && (
                <label className="flex items-center gap-2">
                  Đơn giá / {unit}
                  <NumericInput
                    value={Number(row.customPrice || 0)}
                    onValueChange={(value) => onUpdate(index, { customPrice: value })}
                    disabled={!editable}
                    className="h-8 w-24 rounded-lg border bg-white px-2 text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </label>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--dt-color-primary)]"
                  disabled={!editable}
                  checked={row.includeInCost !== false}
                  onChange={(event) => onUpdate(index, { includeInCost: event.target.checked })}
                />
                Tính vào giá vốn
              </label>
            </div>
            {error && (
              <p role="alert" className="mt-1 pl-10 text-xs font-medium text-red-600">
                {error}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pt-3 text-sm">
        <span className="text-gray-500">Tổng định lượng: {totalIngredientQuantities(rows)}</span>
        {showCost && (
          <span className="font-semibold text-gray-900">
            Tổng giá vốn <span className="ml-2 text-lg tabular-nums">{recipeMoney(totalIngredientCost(rows))}</span>
          </span>
        )}
      </div>
    </div>
  );
}
