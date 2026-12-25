import type { MisaCell, TonKhoRow } from "@/lib/api/analytics-ton-kho";
import { MISA_UNIT_CONVERSIONS } from "@/lib/utils/vat";
import { compare } from "../ke-toan/KeToanShared";

// Bảng so tồn POS với Misa lấy Mã Misa làm đơn vị: các mã POS dùng chung 1 Mã Misa thành 1 dòng gộp
// (đọc ngang ra ngay POS − Misa = Lệch), bên dưới là tồn POS của từng mã.

export interface StockLine {
  /** single: 1 sản phẩm · group: dòng gộp · child: 1 mã trong nhóm · total: dòng Tổng. */
  kind: "single" | "group" | "child" | "total";
  code: string;
  misaCode: string | null;
  name: string;
  unit: string | null;
  productType: string | null;
  origin: string | null;
  category: string | null;
  brand: string | null;
  isActive: boolean | null;
  /** branchId → tồn POS. */
  stock: Record<string, number>;
  total: number;
  prices: TonKhoRow["prices"] | null;
  /** branchId → số trên Misa; null = không có gì để so. */
  cells: Record<string, MisaCell> | null;
  misaTotal: { qty: number; diff: number } | null;
  /** Điều cần biết khi đọc số của dòng này. */
  note: string | null;
}

export interface StockGroup {
  key: string;
  head: StockLine;
  /** Rỗng = sản phẩm đứng một mình. */
  children: StockLine[];
  /** Mã trong nhóm còn tồn nhưng đang bị bộ lọc ẩn; tồn của chúng vẫn nằm trong dòng gộp. */
  hiddenCodes: string[];
}

const round4 = (v: number) => Math.round(v * 10_000) / 10_000;
const sum = (values: number[]) => round4(values.reduce((a, b) => a + b, 0));

const misaKey = (r: TonKhoRow) => r.misaCode?.trim().toUpperCase() || null;

function sumStock(rows: TonKhoRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows)
    for (const [id, qty] of Object.entries(r.stock))
      out[id] = round4((out[id] ?? 0) + qty);
  return out;
}

/** Tổng Misa lấy tồn POS của mọi chi nhánh đang xem, để bằng đúng cột Tổng POS trừ cột Tổng Misa. */
function totalOf(
  total: number,
  cells: StockLine["cells"],
): StockLine["misaTotal"] {
  if (!cells || (!total && !Object.keys(cells).length)) return null;
  const qty = sum(Object.values(cells).map((c) => c.qty));
  return { qty, diff: round4(total - qty) };
}

function noteOf(r: TonKhoRow): string | null {
  // Sản phẩm đổi đơn vị (BSA1): backend đã nhân sẵn tồn POS, giá bán thì không đổi.
  const conversion = MISA_UNIT_CONVERSIONS[r.code];
  if (conversion)
    return `Tồn POS đã nhân ${conversion.factor} để tính theo ${conversion.unitName}, giá bán giữ nguyên`;
  return r.misa?.unit ? `Misa tính theo ${r.misa.unit}` : null;
}

const productLine = (r: TonKhoRow, kind: "single" | "child"): StockLine => {
  const cells = kind === "single" ? (r.misa?.cells ?? null) : null;
  return {
    ...r,
    kind,
    cells,
    misaTotal: totalOf(r.total, cells),
    note: noteOf(r),
  };
};

/** Giá trị chung của cả nhóm; các mã khác nhau thì để trống. */
const common = <K extends keyof TonKhoRow>(rows: TonKhoRow[], key: K) =>
  rows.every((r) => r[key] === rows[0][key]) ? rows[0][key] : null;

function toGroup(key: string, rows: TonKhoRow[]): StockGroup {
  const [first] = rows;
  const visible = sumStock(rows);
  const stock = first.misa?.stock ?? visible;
  const partlyHidden = Object.keys({ ...stock, ...visible }).some(
    (id) => Math.abs((stock[id] ?? 0) - (visible[id] ?? 0)) > 0.001,
  );
  if (rows.length === 1 && !partlyHidden)
    return {
      key,
      head: productLine(first, "single"),
      children: [],
      hiddenCodes: [],
    };
  const shown = new Set(rows.map((r) => r.code));
  const cells = first.misa?.cells ?? null;
  const total = sum(Object.values(stock));
  return {
    key,
    head: {
      kind: "group",
      code: first.code,
      misaCode: first.misaCode,
      name: first.misa?.name ?? first.name,
      unit: common(rows, "unit"),
      productType: common(rows, "productType"),
      origin: common(rows, "origin"),
      category: common(rows, "category"),
      brand: common(rows, "brand"),
      isActive: common(rows, "isActive"),
      stock,
      total,
      prices: null,
      cells,
      misaTotal: totalOf(total, cells),
      note: null,
    },
    children: rows.map((r) => productLine(r, "child")),
    hiddenCodes: partlyHidden
      ? (first.misa?.sharedWith ?? []).filter((c) => !shown.has(c))
      : [],
  };
}

/** Gom các mã dùng chung Mã Misa, nhóm nằm ở chỗ của mã đứng đầu. */
export function buildStockGroups(rows: TonKhoRow[]): StockGroup[] {
  const byKey = new Map<string, TonKhoRow[]>();
  for (const r of rows) {
    const misa = misaKey(r);
    const key = misa ? `misa:${misa}` : `pos:${r.code}`;
    byKey.set(key, [...(byKey.get(key) ?? []), r]);
  }
  return [...byKey].map(([key, list]) => toGroup(key, list));
}

/** Sắp cả nhóm theo dòng gộp, trong nhóm sắp theo từng mã. */
export function sortStockGroups(
  groups: StockGroup[],
  value: (line: StockLine) => unknown,
  dir: "asc" | "desc",
): StockGroup[] {
  const k = dir === "asc" ? 1 : -1;
  const byValue = (a: StockLine, b: StockLine) =>
    k * compare(value(a), value(b));
  return groups
    .map((g) => ({ ...g, children: [...g.children].sort(byValue) }))
    .sort((a, b) => byValue(a.head, b.head));
}

export function totalLine(
  totals: { stock: Record<string, number>; total: number },
  cells: Record<string, MisaCell> | null,
  groups: StockGroup[],
): StockLine {
  const compared = groups.flatMap((g) => g.head.misaTotal ?? []);
  return {
    kind: "total",
    code: "",
    misaCode: null,
    name: "",
    unit: null,
    productType: null,
    origin: null,
    category: null,
    brand: null,
    isActive: null,
    stock: totals.stock,
    total: totals.total,
    prices: null,
    cells,
    misaTotal: cells && {
      qty: sum(compared.map((t) => t.qty)),
      diff: sum(compared.map((t) => t.diff)),
    },
    note: null,
  };
}
