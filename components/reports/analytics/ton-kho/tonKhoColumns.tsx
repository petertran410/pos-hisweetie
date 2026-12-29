import type { ReactNode } from "react";
import type { MisaCell, TonKhoRow } from "@/lib/api/analytics-ton-kho";
import { formatNumber } from "@/lib/utils";
import type { StockLine } from "./tonKhoGroups";

type Branch = { id: number; name: string };
type Value = string | number | null | undefined;

export interface StockColumn {
  key: string;
  /** Tên ngắn dưới tiêu đề nhóm cột. */
  label: string;
  /** Tên đầy đủ: danh sách ẩn/hiện cột, và khi nhóm chỉ còn 1 cột. */
  title: string;
  /** Nhóm cột ở tầng tiêu đề trên (kho, Tổng, Giá bán). */
  group?: string;
  /** Giải thích khi rê chuột vào tiêu đề. */
  hint?: string;
  numeric?: boolean;
  value: (line: StockLine) => Value;
  render?: (value: Value, line: StockLine) => ReactNode;
}

/** Tồn tối đa 4 số lẻ như file Excel; dòng Tổng cộng nhiều đơn vị nên chỉ cần 2. */
const num = (v: number, line: StockLine) =>
  formatNumber(v, "en-US", { max: line.kind === "total" ? 2 : 4 });

const Muted = ({ children }: { children: ReactNode }) => (
  <span style={{ color: "var(--dt-color-text-muted)" }}>{children}</span>
);

/** Tồn POS: âm tô đỏ, 0 để mờ. */
const stockCell = (v: Value, line: StockLine) => {
  if (typeof v !== "number") return "";
  if (!v) return <Muted>0</Muted>;
  return v < 0 ? (
    <span style={{ color: "var(--dt-color-sale)" }}>{num(v, line)}</span>
  ) : (
    num(v, line)
  );
};

/** Dòng không có gì để so với Misa thì ghi dấu –, khỏi tưởng là thiếu số. */
const noMisa = (line: StockLine) =>
  line.cells || line.kind === "child" ? "" : <Muted>–</Muted>;

const misaCell = (v: Value, line: StockLine) => {
  if (typeof v !== "number") return noMisa(line);
  return v ? num(v, line) : <Muted>0</Muted>;
};

/** Lệch: đỏ = POS ít hơn Misa, xanh = POS nhiều hơn, 0 = khớp. */
const diffCell = (v: Value, line: StockLine) => {
  if (typeof v !== "number") return noMisa(line);
  if (!v) return <Muted>0</Muted>;
  return v < 0 ? (
    <span className="font-semibold" style={{ color: "var(--dt-color-sale)" }}>
      {num(v, line)}
    </span>
  ) : (
    <span className="font-semibold text-blue-700">+{num(v, line)}</span>
  );
};

export const text = (
  key: string,
  title: string,
  value: (line: StockLine) => Value,
  render?: StockColumn["render"],
): StockColumn => ({ key, label: title, title, value, render });

const PRODUCT_COLUMNS: StockColumn[] = [
  text("code", "Mã POS", (l) => l.code),
  text(
    "misaCode",
    "Mã Misa",
    (l) => l.misaCode,
    (v, l) =>
      v && l.kind !== "child" ? (
        <span className="block min-w-[90px] max-w-[150px] [overflow-wrap:anywhere]">
          {v}
        </span>
      ) : (
        ""
      ),
  ),
  text(
    "name",
    "Tên hàng",
    (l) => l.name,
    (v, l) => (
      <span className="block min-w-[180px] max-w-[320px]">
        {v}
        {l.note && (
          <span
            className="block text-[11px] font-normal"
            style={{ color: "var(--dt-color-text-muted)" }}>
            {l.note}
          </span>
        )}
      </span>
    ),
  ),
  text("unit", "ĐVT", (l) => l.unit),
  text("productType", "Loại hàng", (l) => l.productType),
  text("origin", "Nguồn gốc", (l) => l.origin),
  text("category", "Danh mục", (l) => l.category),
  text("brand", "Thương hiệu", (l) => l.brand),
  text("status", "Trạng thái", (l) =>
    l.isActive === null
      ? null
      : l.isActive
        ? "Đang kinh doanh"
        : "Ngừng kinh doanh",
  ),
];

/** Cột ẩn sẵn cho bảng đỡ rộng; file Excel luôn có đủ cột. */
export const HIDDEN_BY_DEFAULT = [
  "productType",
  "origin",
  "category",
  "brand",
  "status",
];

const priceColumn = (
  key: keyof TonKhoRow["prices"],
  label: string,
  title: string,
): StockColumn => ({
  key,
  label,
  title,
  group: "Giá bán",
  numeric: true,
  value: (l) => l.prices?.[key],
  render: (v) => (typeof v === "number" ? formatNumber(v) : ""),
});
const PRICE_COLUMNS: StockColumn[] = [
  priceColumn("wholesaleHcm", "Buôn HCM", "Bảng giá buôn HCM"),
  priceColumn("wholesaleHn", "Buôn HN", "Bảng giá buôn HN"),
  priceColumn("retailHcm", "Lẻ HCM", "Bảng giá lẻ HCM"),
  priceColumn("base", "Chung", "Bảng giá chung"),
];

const DIFF_HINT =
  "Tồn POS trừ tồn Misa. Đỏ: POS ít hơn Misa. Xanh: POS nhiều hơn Misa.";

function branchColumns(b: Branch, compared: boolean): StockColumn[] {
  const pos: StockColumn = {
    key: `branch-${b.id}`,
    label: "POS",
    title: b.name,
    group: b.name,
    numeric: true,
    // Có số Misa mà POS hết hàng thì ghi 0 để phép trừ đọc được trên dòng.
    value: (l) => l.stock[b.id] ?? (l.cells?.[b.id] ? 0 : undefined),
    render: stockCell,
  };
  if (!compared) return [pos];
  const misa = (
    key: keyof MisaCell,
    label: string,
    title: string,
    extra: Partial<StockColumn>,
  ): StockColumn => ({
    key: `misa-${key}-${b.id}`,
    label,
    title: `${title} ${b.name}`,
    group: b.name,
    numeric: true,
    value: (l) => l.cells?.[b.id]?.[key],
    ...extra,
  });
  return [
    pos,
    misa("qty", "Misa", "Tồn Misa", { render: misaCell }),
    misa("diff", "Lệch", "Chênh lệch", { render: diffCell, hint: DIFF_HINT }),
    misa("unpushed", "Chưa đẩy", "Bán, chưa đẩy Misa", {
      render: (v, l) => (typeof v === "number" && v ? num(v, l) : ""),
      hint: "Đã bán trên POS trong 14 ngày gần nhất nhưng chưa đẩy sang Misa.",
    }),
  ];
}

const POS_TOTAL: StockColumn = {
  key: "total",
  label: "POS",
  title: "Tổng tồn",
  group: "Tổng các kho",
  numeric: true,
  value: (l) => l.total,
  render: stockCell,
};
const MISA_TOTALS: StockColumn[] = [
  {
    ...POS_TOTAL,
    key: "misaTotal-qty",
    label: "Misa",
    title: "Tổng tồn Misa",
    value: (l) => l.misaTotal?.qty,
    render: misaCell,
  },
  {
    ...POS_TOTAL,
    key: "misaTotal-diff",
    label: "Lệch",
    title: "Chênh lệch tổng tồn",
    value: (l) => l.misaTotal?.diff,
    render: diffCell,
    hint: DIFF_HINT,
  },
];

/** Cột số: kho có trên Misa đứng trước, rồi tới chi nhánh chỉ có trên POS, cuối là tổng. */
export function quantityColumns(
  branches: Branch[],
  compared: Branch[],
): StockColumn[] {
  const onMisa = (b: Branch) => compared.some((m) => m.id === b.id);
  return [
    ...branches.filter(onMisa).flatMap((b) => branchColumns(b, true)),
    ...branches
      .filter((b) => !onMisa(b))
      .flatMap((b) => branchColumns(b, false)),
    POS_TOTAL,
    ...(compared.length ? MISA_TOTALS : []),
  ];
}

export const stockColumns = (
  branches: Branch[],
  compared: Branch[],
): StockColumn[] => [
  ...PRODUCT_COLUMNS,
  ...quantityColumns(branches, compared),
  ...PRICE_COLUMNS,
];
