// Nhóm phiếu chi hiện ở trang Phiếu chi kho; phiếu khác mở ở Tài chính nội bộ.
const WAREHOUSE_EXPENSE_CATEGORIES = [
  "DELIVERY_FEE",
  "FUEL",
  "VEHICLE_CARE",
  "OTHER_EXPENSE",
];

/** Link mở phiếu gốc (theo mã) từ sổ quỹ / chốt sổ. */
export const entryHref = (entry: {
  code: string;
  direction: string;
  category: string;
}) =>
  `${
    entry.direction === "EXPENSE" &&
    WAREHOUSE_EXPENSE_CATEGORIES.includes(entry.category)
      ? "/tai-chinh/phieu-chi-kho"
      : "/tai-chinh/tai-chinh-noi-bo"
  }?Code=${encodeURIComponent(entry.code)}`;
