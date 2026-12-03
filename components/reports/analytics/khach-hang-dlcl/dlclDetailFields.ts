// Cột của bảng chi tiết các trang ĐLCL: dùng chung cho bảng trên màn hình và file Excel.

/** Cột có thể hiện của bảng chi tiết (tableEx), theo thứ tự phần tử trong DetailRow. */
export type DetailField =
  | "date"
  | "invoiceCode"
  | "customerName"
  | "customerCode"
  | "productCode"
  | "productName"
  | "quantity"
  | "price"
  | "discount"
  | "amount"
  | "free"
  | "parentName"
  | "representative"
  /** Giảm giá hóa đơn chia về dòng theo tiền hàng. */
  | "invoiceDiscount";

export const DETAIL_FIELD_INDEX: Record<DetailField, number> = {
  date: 0,
  invoiceCode: 1,
  customerName: 2,
  customerCode: 3,
  productCode: 4,
  productName: 5,
  quantity: 6,
  price: 7,
  discount: 8,
  amount: 9,
  free: 10,
  parentName: 11,
  representative: 12,
  invoiceDiscount: 13,
};

export const DETAIL_LABEL: Record<DetailField, string> = {
  date: "Thời gian mua",
  invoiceCode: "Mã hóa đơn",
  customerName: "Tên khách",
  customerCode: "Mã khách",
  productCode: "Mã hàng",
  productName: "Tên hàng",
  quantity: "Số lượng hàng",
  price: "Đơn giá",
  discount: "Giảm giá",
  amount: "Tổng tiền hàng",
  free: "Giảm 100% hóa đơn",
  parentName: "Tên khách cha",
  representative: "Người đại diện",
  invoiceDiscount: "Giảm giá trên hóa đơn",
};

export const DETAIL_NUMERIC = new Set<DetailField>([
  "quantity",
  "price",
  "discount",
  "amount",
  "invoiceDiscount",
]);
