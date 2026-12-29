import type { RecipeIngredientPayload, RecipeStatus, RecipeType } from "@/lib/api/recipes";
import { formatCurrency, formatNumber } from "@/lib/utils";

export const RECIPE_TYPE_LABEL: Record<RecipeType, string> = {
  FINISHED_PRODUCT: "Thành phẩm",
  SEMI_FINISHED: "Bán thành phẩm",
};
export const RECIPE_STATUS_LABEL: Record<RecipeStatus, string> = {
  PUBLISHED: "Đang công khai",
  DRAFT: "Bản nháp",
  ARCHIVED: "Đã lưu trữ",
};
export const RECIPE_STATUS_COLOR: Record<RecipeStatus, string> = {
  PUBLISHED: "bg-green-100 text-green-700",
  DRAFT: "bg-amber-100 text-amber-700",
  ARCHIVED: "bg-gray-100 text-gray-600",
};

export const recipeMoney = (value?: number | null) =>
  value == null ? "—" : `${formatCurrency(Math.round(Number(value)))}đ`;

/** "500 ml / ly" */
export const recipeYield = (recipe: { quantity?: number | null; quantityUnit?: string | null; unit?: string | null }) => {
  if (recipe.quantity == null) return recipe.unit || "—";
  const amount = `${formatNumber(recipe.quantity)} ${recipe.quantityUnit || ""}`.trim();
  return recipe.unit ? `${amount} / ${recipe.unit}` : amount;
};

/** Trang khách xem của công thức; null khi chưa công khai. */
export const publicRecipePath = (recipe: { status: RecipeStatus; slug?: string | null }) =>
  recipe.status === "PUBLISHED" && recipe.slug ? `/cong-thuc/${recipe.slug}` : null;

export const ingredientUnitCost = (row: RecipeIngredientPayload) => {
  if (row.includeInCost === false) return null;
  if (row.sourceType === "CUSTOM") return Number(row.customPrice || 0);
  if (row.sourceType === "PRODUCT") {
    return row.product?.unitCost == null ? null : Number(row.product.unitCost);
  }
  const unitCost = row.unitCostSnapshot ?? row.recipeReference?.costPerOutputUnit;
  return unitCost == null ? null : Number(unitCost);
};

export const ingredientLineCost = (row: RecipeIngredientPayload) => {
  const unitCost = ingredientUnitCost(row);
  return unitCost == null ? null : unitCost * Number(row.quantity || 0);
};

export const totalIngredientCost = (rows: RecipeIngredientPayload[]) =>
  rows.reduce((total, row) => total + (ingredientLineCost(row) || 0), 0);
