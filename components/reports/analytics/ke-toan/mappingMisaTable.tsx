import { foldSearch } from "@/components/ui/filters/foldSearch";
import type { MisaReport, MisaRow } from "@/lib/api/analytics-ke-toan";
import type { MisaCell, TonKhoRow } from "@/lib/api/analytics-ton-kho";
import {
  quantityColumns,
  text,
  type StockColumn,
} from "../ton-kho/tonKhoColumns";
import {
  buildStockGroups,
  totalLine,
  type StockGroup,
  type StockLine,
} from "../ton-kho/tonKhoGroups";
import type { KeToanColumn } from "./KeToanShared";

// Mapping Misa dùng chung bảng với Tồn Kho Theo Ngày: các mã POS cùng Mã Misa thành 1 nhóm.

const NO_PRICES: TonKhoRow["prices"] = {
  wholesaleHcm: null,
  wholesaleHn: null,
  retailHcm: null,
  base: null,
};

const toStockRow = (r: MisaRow): TonKhoRow => ({
  ...r,
  misaCode: r.misaCode?.trim() || null,
  unit: null,
  brand: null,
  isActive: true,
  prices: NO_PRICES,
});

export const mappingGroups = (rows: MisaRow[]) =>
  buildStockGroups(rows.map(toStockRow));

const groupKey = (r: MisaRow) =>
  r.misaCode?.trim().toUpperCase() || `pos:${r.code}`;

/**
 * Tìm theo mã / tên POS, mã / tên Misa: không dấu, đủ mọi từ, không cần đúng thứ tự.
 * Khớp 1 mã thì giữ cả nhóm dùng chung Mã Misa, để dòng gộp vẫn so đúng với Misa.
 */
export function searchMapping(rows: MisaRow[], search: string): MisaRow[] {
  const words = foldSearch(search).split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  const found = new Set(
    rows
      .filter((r) => {
        const target = foldSearch(
          [r.code, r.name, r.misaCode, r.misaName].filter(Boolean).join(" "),
        );
        return words.every((w) => target.includes(w));
      })
      .map(groupKey),
  );
  return rows.filter((r) => found.has(groupKey(r)));
}

/** Dòng Tổng của các dòng đang hiện; số Misa mỗi nhóm chỉ cộng 1 lần. */
export function mappingTotals(
  rows: MisaRow[],
  groups: StockGroup[],
  withMisa: boolean,
): StockLine {
  const stock: Record<string, number> = {};
  for (const r of rows)
    for (const [id, qty] of Object.entries(r.stock))
      stock[id] = (stock[id] ?? 0) + qty;
  const cells: Record<string, MisaCell> = {};
  for (const g of groups)
    for (const [id, c] of Object.entries(g.head.cells ?? {})) {
      const sum = (cells[id] ??= { qty: 0, diff: 0, unpushed: 0 });
      sum.qty += c.qty;
      sum.diff += c.diff;
      sum.unpushed += c.unpushed;
    }
  return totalLine(
    { stock, total: Object.values(stock).reduce((a, b) => a + b, 0) },
    withMisa ? cells : null,
    groups,
  );
}

const round4 = (v: number) => Math.round(v * 10_000) / 10_000;

/** Cột file Excel: mỗi mã POS 1 dòng, số Misa và lệch là của cả nhóm dùng chung Mã Misa. */
export function mappingExportColumns(
  data: MisaReport,
): KeToanColumn<MisaRow>[] {
  const compared = data.misa.status === "ok" ? data.misa.branches : [];
  const sum = (values: Record<string, number>) =>
    Object.values(values).reduce((a, b) => a + b, 0);
  const misaQty = (r: MisaRow) =>
    r.misa &&
    round4(Object.values(r.misa.cells).reduce((a, c) => a + c.qty, 0));
  return [
    { key: "code", label: "Mã POS" },
    { key: "name", label: "Tên hàng" },
    { key: "productType", label: "Loại hàng" },
    { key: "category", label: "Nhóm hàng" },
    { key: "origin", label: "Nguồn gốc" },
    { key: "misaCode", label: "Mã Misa" },
    { key: "misaName", label: "Tên Misa" },
    { key: "misaUnit", label: "ĐVT Misa" },
    ...data.branches.flatMap((b): KeToanColumn<MisaRow>[] => [
      {
        key: `pos-${b.id}`,
        label: `Tồn POS ${b.name}`,
        value: (r) => r.stock[b.id] ?? 0,
      },
      ...(compared.some((m) => m.id === b.id)
        ? [
            {
              key: `misa-${b.id}`,
              label: `Tồn Misa ${b.name}`,
              value: (r: MisaRow) => r.misa && (r.misa.cells[b.id]?.qty ?? 0),
            },
            {
              key: `diff-${b.id}`,
              label: `Lệch ${b.name}`,
              value: (r: MisaRow) => r.misa && (r.misa.cells[b.id]?.diff ?? 0),
            },
            {
              key: `unpushed-${b.id}`,
              label: `Bán, chưa đẩy Misa ${b.name}`,
              value: (r: MisaRow) =>
                r.misa && (r.misa.cells[b.id]?.unpushed ?? 0),
            },
          ]
        : []),
    ]),
    { key: "total", label: "Tổng tồn POS" },
    ...(compared.length
      ? [
          { key: "misaTotal", label: "Tổng tồn Misa", value: misaQty },
          {
            key: "diffTotal",
            label: "Lệch tổng",
            value: (r: MisaRow) =>
              r.misa &&
              round4(sum(r.misa.stock ?? r.stock) - (misaQty(r) ?? 0)),
          },
        ]
      : []),
  ];
}

/** Cột ẩn sẵn để thấy hết phần số mà không phải cuộn ngang. */
export const MAPPING_HIDDEN = ["productType", "category", "origin"];

export function mappingColumns(data: MisaReport): StockColumn[] {
  const { rows, branches, misa } = data;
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
    <span className="block min-w-[150px] max-w-[280px]">{v}</span>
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
    ...quantityColumns(branches, misa.status === "ok" ? misa.branches : []),
  ];
}
