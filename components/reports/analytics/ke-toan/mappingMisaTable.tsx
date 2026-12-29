import type { MisaRow } from "@/lib/api/analytics-ke-toan";
import type { TonKhoRow } from "@/lib/api/analytics-ton-kho";
import { stockCell, text, type StockColumn } from "../ton-kho/tonKhoColumns";
import { buildStockGroups, type StockLine } from "../ton-kho/tonKhoGroups";

// Mapping Misa dùng chung bảng với Tồn Kho Theo Ngày: các mã POS cùng Mã Misa thành 1 nhóm.

const NO_PRICES: TonKhoRow["prices"] = {
  wholesaleHcm: null,
  wholesaleHn: null,
  retailHcm: null,
  base: null,
};

const toStockRow = (r: MisaRow): TonKhoRow => ({
  code: r.code,
  misaCode: r.misaCode?.trim() || null,
  name: r.name,
  unit: null,
  brand: null,
  productType: r.productType,
  origin: r.origin,
  category: r.category,
  isActive: true,
  stock: { hn: r.onhandHn, sg: r.onhandSg },
  total: r.onhandHn + r.onhandSg,
  prices: NO_PRICES,
  misa: null,
});

export const mappingGroups = (rows: MisaRow[]) =>
  buildStockGroups(rows.map(toStockRow));

export const mappingTotals = (totals: {
  onhandHn: number;
  onhandSg: number;
}): StockLine => ({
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
  stock: { hn: totals.onhandHn, sg: totals.onhandSg },
  total: totals.onhandHn + totals.onhandSg,
  prices: null,
  cells: null,
  misaTotal: null,
  note: null,
});

const stockColumn = (
  key: string,
  title: string,
  value: StockColumn["value"],
): StockColumn => ({
  key,
  label: title,
  title,
  group: "Tồn POS",
  numeric: true,
  value,
  render: stockCell,
});

export function mappingColumns(rows: MisaRow[]): StockColumn[] {
  const byCode = new Map(rows.map((r) => [r.code, r]));
  const firstOfMisa = new Map<string, MisaRow>();
  for (const r of rows) {
    const key = r.misaCode?.trim().toUpperCase();
    if (key && !firstOfMisa.has(key)) firstOfMisa.set(key, r);
  }
  // Mã con chỉ ghi khi khác dòng gộp, để thấy ngay chỗ khai Tên / ĐVT Misa không khớp nhau.
  const misaText = (field: "misaName" | "misaUnit") => (l: StockLine) => {
    const own = byCode.get(l.code)?.[field];
    if (l.kind !== "child") return own;
    const head = firstOfMisa.get(l.misaCode?.toUpperCase() ?? "")?.[field];
    return own === head ? "" : own || "(Trống)";
  };
  const wide: StockColumn["render"] = (v) => (
    <span className="block min-w-[180px] max-w-[320px]">{v}</span>
  );
  return [
    text("code", "Mã POS", (l) => l.code),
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
    text("productType", "Loại hàng", (l) => l.productType),
    text("category", "Nhóm hàng", (l) => l.category),
    text("origin", "Nguồn gốc", (l) => l.origin),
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
    text("misaName", "Tên Misa", misaText("misaName"), wide),
    text("misaUnit", "ĐVT Misa", misaText("misaUnit")),
    stockColumn("onhandHn", "Kho Hà Nội", (l) => l.stock.hn),
    stockColumn("onhandSg", "Kho Sài Gòn", (l) => l.stock.sg),
    stockColumn("total", "Tổng", (l) => l.total),
  ];
}
