import type { PublicRecipeCard } from "./types";

type RecipeYield = PublicRecipeCard["yield"];

/** Số trên trang cho khách theo kiểu Việt Nam, giống trang bảng giá. */
export const quantity = (value: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value);

export const money = (value: number) => `${new Intl.NumberFormat("vi-VN").format(Math.round(value))}đ`;

/** "500 ml mỗi ly" */
export function formatYield(value: RecipeYield) {
  if (value.quantity == null) return value.unit ? `1 ${value.unit}` : "";
  const amount = [quantity(value.quantity), value.quantityUnit].filter(Boolean).join(" ");
  return value.unit ? `${amount} mỗi ${value.unit}` : amount;
}
