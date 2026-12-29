import type { RecipeIngredientPayload } from "@/lib/api/recipes";
import { formatNumber } from "@/lib/utils";

export const INGREDIENT_UNITS = ["ml", "gram", "lát", "quả"] as const;

export const normalizeIngredientUnit = (unit?: string | null) => {
  const normalized = unit?.trim().toLowerCase();
  if (normalized === "g" || normalized === "gr") return "gram";
  return INGREDIENT_UNITS.find((option) => option === normalized) || "gram";
};

/** Đơn vị lấy theo sản phẩm / bán thành phẩm đã chọn; undefined = người dùng tự chọn. */
export const sourceUnit = (row: RecipeIngredientPayload) => {
  if (row.sourceType === "SEMI_FINISHED") {
    const unit = row.recipeReference?.quantityUnit?.trim().toLowerCase();
    return unit === "ml" || unit === "gram" ? unit : undefined;
  }
  if (row.sourceType === "PRODUCT") {
    const weightUnit = row.product?.weightUnit?.trim().toLowerCase();
    if (weightUnit === "g" || weightUnit === "gram" || weightUnit === "gr") return "gram";
    if (weightUnit === "ml") return "ml";
    const unit = row.product?.unit?.trim().toLowerCase();
    return INGREDIENT_UNITS.find((option) => option === unit);
  }
  return undefined;
};

export const totalIngredientQuantities = (rows: RecipeIngredientPayload[]) => {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const unit = normalizeIngredientUnit(row.unit || row.customUnit);
    totals.set(unit, (totals.get(unit) || 0) + Number(row.quantity || 0));
  }
  return Array.from(totals, ([unit, quantity]) => `${formatNumber(quantity)} ${unit}`).join(" + ");
};
