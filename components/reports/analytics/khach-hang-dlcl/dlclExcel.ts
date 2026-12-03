import type { CellObject, WorkSheet } from "xlsx-js-style";
import type { AnalyticsMetric } from "@/lib/api/analytics-reports";
import type {
  DetailRow,
  DetailTable,
  ReturnRow,
  DlclFilters,
  DlclOptions,
  DlclPeriod,
  Pivot,
  PivotMeasure,
  PivotNode,
  StrategicProgram,
} from "@/lib/api/analytics-khach-hang-dlcl";
import type { AccountRow } from "@/lib/api/analytics-kinh-doanh";
import { formatDate } from "@/lib/utils";
import { BLANK_LABEL, metricTitle } from "../analyticsFormat";
import { measureLabel, momColor, periodText } from "./dlclFormat";
import {
  DETAIL_FIELD_INDEX,
  DETAIL_LABEL,
  DETAIL_NUMERIC,
  type DetailField,
} from "./dlclDetailFields";

// Xuất Excel các trang ĐLCL: mỗi bảng / biểu đồ của trang là 1 sheet, cộng sheet "Bộ lọc".

type Value = string | number | null;
/** int: #,##0 · pct: 0.00% · mom: 0.00% tô màu như trên bảng · date: YYYY-MM-DD → ngày thật của Excel. */
export type DlclFormat = "text" | "int" | "pct" | "mom" | "date";

interface SheetRow {
  cells: Value[];
  bold?: boolean;
  /** Hàng con (gộp nhóm trong Excel, thu gọn / mở rộng được). */
  child?: boolean;
}

export interface DlclSheet {
  name: string;
  /** 1 dòng tiêu đề, hoặc 2 dòng (cột tháng gộp ô phía trên các chỉ số). */
  head: string[][];
  /** Số cột đầu là tên hàng (tiêu đề gộp dọc khi có 2 dòng tiêu đề). */
  keyCols: number;
  /** Số cột của mỗi nhóm tiêu đề khi có 2 dòng tiêu đề. */
  span: number;
  formats: DlclFormat[];
  rows: SheetRow[];
  total?: Value[];
  filter?: boolean;
  /** Ô gộp dọc trong thân bảng: row = chỉ số hàng thân bảng (0 = hàng đầu sau tiêu đề). */
  merges?: { row: number; col: number; rows: number }[];
}

const measureFormat = (m: PivotMeasure): DlclFormat =>
  m === "mom" ? "mom" : m === "margin" ? "pct" : "int";

/** Bảng matrix → sheet. rowHeader "A / B": cấp 1 và cấp 2 tách thành 2 cột. */
export function pivotSheet(
  name: string,
  pivot: Pivot,
  rowHeader: string,
  metric: AnalyticsMetric,
  labels?: Partial<Record<PivotMeasure, string>>,
): DlclSheet {
  const keys = rowHeader.split(" / ");
  const { columns, measures } = pivot;
  const multi = measures.length > 1;
  const colNames = columns.map((c) =>
    [c.group, c.label ?? BLANK_LABEL].filter(Boolean).join(" "),
  );
  const flat = (cells: (number | null)[][]) =>
    columns.flatMap((_, ci) => measures.map((_m, mi) => cells[ci]?.[mi]));
  const line = (key: string[], n: PivotNode): Value[] => [
    ...keys.map((_, i) => key[i] ?? ""),
    ...flat(n.cells).map((v) => v ?? null),
  ];

  const rows: SheetRow[] = [];
  for (const r of pivot.rows) {
    const parent = r.label ?? BLANK_LABEL;
    rows.push({ cells: line([parent], r), bold: !!r.children?.length });
    for (const c of r.children ?? []) {
      rows.push({
        cells: line([parent, c.label ?? BLANK_LABEL], c),
        child: true,
      });
    }
  }
  const measureNames = measures.map(
    (m) => labels?.[m] ?? measureLabel(m, metric),
  );
  return {
    name,
    head: multi
      ? [
          [
            ...keys,
            ...colNames.flatMap((c) => measures.map((_, i) => (i ? "" : c))),
          ],
          [...keys.map(() => ""), ...columns.flatMap(() => measureNames)],
        ]
      : [[...keys, ...colNames]],
    keyCols: keys.length,
    span: measures.length,
    formats: [
      ...keys.map((): DlclFormat => "text"),
      ...columns.flatMap(() => measures.map(measureFormat)),
    ],
    rows,
    total: [
      "Tổng",
      ...keys.slice(1).map(() => ""),
      ...flat(pivot.total).map((v) => v ?? null),
    ],
  };
}

/** Bảng phẳng 1 dòng tiêu đề (số liệu của biểu đồ, bộ lọc…). */
export function listSheet(
  name: string,
  columns: { label: string; format: DlclFormat }[],
  rows: Value[][],
): DlclSheet {
  return {
    name,
    head: [columns.map((c) => c.label)],
    keyCols: 1,
    span: 1,
    formats: columns.map((c) => c.format),
    rows: rows.map((cells) => ({ cells })),
  };
}

/**
 * Bảng chi tiết từng dòng hàng → sheet có bộ lọc tự động + dòng Tổng.
 * Có returns (xuất chi tiết): thêm dòng phiếu trả (cột Loại), cột Số lượng trả hàng, Tiền hàng
 * trả, Tổng tiền hàng sau trả hàng (dòng trả mang số âm → cộng cột này ra số sau trả).
 */
export function detailSheet(
  name: string,
  detail: DetailTable,
  fields: DetailField[],
  returns?: ReturnRow[],
): DlclSheet {
  const value = (r: DetailTable["rows"][number], f: DetailField): Value => {
    const v = r[DETAIL_FIELD_INDEX[f]];
    if (f === "free") return v ? "Có" : "Không";
    return typeof v === "boolean" ? null : v;
  };
  const sum = (f: DetailField) =>
    detail.rows.reduce((s, r) => s + Number(r[DETAIL_FIELD_INDEX[f]] ?? 0), 0);
  const fieldFormat = (f: DetailField): DlclFormat =>
    f === "date" ? "date" : DETAIL_NUMERIC.has(f) ? "int" : "text";
  if (returns) {
    const retValue = (r: ReturnRow, f: DetailField): Value => {
      const map: Partial<Record<DetailField, Value>> = {
        date: r.date,
        invoiceCode: r.code,
        customerName: r.customerName,
        customerCode: r.customerCode,
        productCode: r.productCode,
        productName: r.productName,
        price: r.price,
        parentName: r.parentName,
        representative: r.representative,
      };
      return map[f] ?? null;
    };
    type Line = { date: string; code: string; cells: Value[] };
    const sale: Line[] = detail.rows.map((r) => {
      const amount = (r[DETAIL_FIELD_INDEX.amount] as number | null) ?? null;
      return {
        date: r[0],
        code: r[1],
        cells: [
          "Hóa đơn",
          ...fields.map((f) => value(r, f)),
          null,
          null,
          amount,
        ],
      };
    });
    const ret: Line[] = returns.map((r) => ({
      date: r.date,
      code: r.code,
      cells: [
        "Trả hàng",
        ...fields.map((f) => retValue(r, f)),
        r.quantity,
        r.amount,
        -r.amount,
      ],
    }));
    const lines = [...sale, ...ret].sort(
      (a, b) => b.date.localeCompare(a.date) || b.code.localeCompare(a.code),
    );
    const retQty = returns.reduce((s, r) => s + r.quantity, 0);
    const retAmount = returns.reduce((s, r) => s + r.amount, 0);
    return {
      name,
      head: [
        [
          "Loại",
          ...fields.map((f) =>
            f === "invoiceCode" ? "Mã hóa đơn / phiếu trả" : DETAIL_LABEL[f],
          ),
          "Số lượng trả hàng",
          "Tiền hàng trả",
          "Tổng tiền hàng sau trả hàng",
        ],
      ],
      keyCols: 1,
      span: 1,
      formats: ["text", ...fields.map(fieldFormat), "int", "int", "int"],
      rows: lines.map((l) => ({ cells: l.cells })),
      total: lines.length
        ? [
            "Tổng",
            ...fields.map((f) =>
              f === "quantity" || f === "amount" ? sum(f) : null,
            ),
            retQty,
            retAmount,
            sum("amount") - retAmount,
          ]
        : undefined,
      filter: true,
    };
  }
  return {
    name,
    head: [fields.map((f) => DETAIL_LABEL[f])],
    keyCols: 1,
    span: 1,
    formats: fields.map((f) =>
      f === "date" ? "date" : DETAIL_NUMERIC.has(f) ? "int" : "text",
    ),
    rows: detail.rows.map((r) => ({ cells: fields.map((f) => value(r, f)) })),
    total: detail.rows.length
      ? fields.map((f, i) =>
          i === 0 ? "Tổng" : f === "quantity" || f === "amount" ? sum(f) : null,
        )
      : undefined,
    filter: true,
  };
}

/**
 * Xuất chi tiết: hóa đơn bán và phiếu trả hàng của từng hàng bảng theo khách (người đại diện /
 * khách cha / khách). Hóa đơn gom từ bảng chi tiết dòng hàng (đủ dòng); phiếu trả lấy theo cùng
 * bộ lọc với cột Số lượng trả hàng. Dòng tổng mỗi hàng = cột Tổng của bảng theo khách (tiền
 * hàng, số lượng trả hàng, tổng tiền hàng sau trả hàng). Hàng con thu gọn được.
 */
export function invoiceGroupSheet(
  name: string,
  rowHeader: string,
  /** Thứ tự hàng như bảng theo khách trên màn hình. */
  order: (string | null)[],
  detail: DetailTable,
  labelOf: (r: DetailRow) => string | null,
  returns: { rows: ReturnRow[]; labelOf: (r: ReturnRow) => string | null },
): DlclSheet {
  type Doc = {
    kind: "inv" | "ret";
    date: string;
    code: string;
    customerCode: string | null;
    customerName: string | null;
    quantity: number;
    amount: number | null;
    /** Giảm giá hóa đơn (phần chia cho các dòng hàng trong phạm vi trang). */
    discount: number | null;
  };
  const groups = new Map<string, Map<string, Doc>>();
  const keyOf = (label: string | null) => label ?? BLANK_LABEL;
  const add = (
    label: string | null,
    key: string,
    doc: Omit<Doc, "quantity" | "amount" | "discount">,
    q: number,
    amt: number | null,
    disc: number | null = null,
  ) => {
    const k = keyOf(label);
    if (!groups.has(k)) groups.set(k, new Map());
    const g = groups.get(k)!;
    const d = g.get(key) ?? {
      ...doc,
      quantity: 0,
      amount: null,
      discount: null,
    };
    d.quantity += q;
    if (amt !== null) d.amount = (d.amount ?? 0) + amt;
    if (disc !== null) d.discount = (d.discount ?? 0) + disc;
    g.set(key, d);
  };
  for (const r of detail.rows)
    add(
      labelOf(r),
      `i\u0001${r[1]}\u0001${r[3] ?? ""}`,
      {
        kind: "inv",
        date: r[0],
        code: r[1],
        customerCode: r[3],
        customerName: r[2],
      },
      r[6],
      r[9],
      r[13] ?? null,
    );
  for (const r of returns.rows)
    add(
      returns.labelOf(r),
      `r\u0001${r.code}\u0001${r.customerCode ?? ""}`,
      {
        kind: "ret",
        date: r.date,
        code: r.code,
        customerCode: r.customerCode,
        customerName: r.customerName,
      },
      r.quantity,
      r.amount,
    );

  const labels = [...new Set([...order.map(keyOf), ...groups.keys()])];
  const totals = (list: Doc[]) => {
    const inv = list.filter((x) => x.kind === "inv");
    const ret = list.filter((x) => x.kind === "ret");
    const s = (l: Doc[], f: "quantity" | "amount") =>
      l.reduce((t, x) => t + (x[f] ?? 0), 0);
    const amount = s(inv, "amount");
    const retAmount = s(ret, "amount");
    return {
      nInv: inv.length,
      nRet: ret.length,
      qty: s(inv, "quantity"),
      retQty: s(ret, "quantity"),
      amount,
      discount: inv.reduce((t, x) => t + roundOrZero(x.discount), 0),
      retAmount,
      net: amount - retAmount,
    };
  };
  const count = (t: ReturnType<typeof totals>) =>
    t.nRet ? `${t.nInv} hóa đơn · ${t.nRet} phiếu trả` : `${t.nInv} hóa đơn`;
  const summary = (label: string, t: ReturnType<typeof totals>): Value[] => [
    label,
    null,
    null,
    count(t),
    null,
    null,
    t.qty,
    t.retQty || null,
    t.amount,
    t.discount || null,
    t.retAmount || null,
    t.net,
  ];
  const rows: SheetRow[] = [];
  const all: Doc[] = [];
  for (const label of labels) {
    const list = [...(groups.get(label)?.values() ?? [])].sort(
      (a, b) =>
        (a.kind === b.kind ? 0 : a.kind === "inv" ? -1 : 1) ||
        b.date.localeCompare(a.date) ||
        b.code.localeCompare(a.code),
    );
    all.push(...list);
    rows.push({ cells: summary(label, totals(list)), bold: true });
    for (const x of list) {
      const inv = x.kind === "inv";
      rows.push({
        cells: [
          label,
          inv ? "Hóa đơn" : "Trả hàng",
          x.date,
          x.code,
          x.customerCode,
          x.customerName,
          inv ? x.quantity : null,
          inv ? null : x.quantity,
          inv ? x.amount : null,
          inv && x.discount ? Math.round(x.discount) : null,
          inv ? null : x.amount,
          inv ? x.amount : x.amount === null ? null : -x.amount,
        ],
        child: true,
      });
    }
  }
  return {
    name,
    head: [
      [
        rowHeader,
        "Loại",
        "Ngày",
        "Mã chứng từ",
        "Mã khách",
        "Tên khách",
        "Số lượng hàng",
        "Số lượng trả hàng",
        "Tổng tiền hàng",
        "Giảm giá trên hóa đơn",
        "Tiền hàng trả",
        "Tổng tiền hàng sau trả hàng",
      ],
    ],
    keyCols: 1,
    span: 1,
    formats: [
      "text",
      "text",
      "date",
      "text",
      "text",
      "text",
      "int",
      "int",
      "int",
      "int",
      "int",
      "int",
    ],
    rows,
    total: summary("Tổng", totals(all)),
    filter: true,
  };
}

const roundOrZero = (v: number | null) => (v ? Math.round(v) : 0);

/**
 * Doanh số · lợi nhuận · công nợ theo tài khoản (Kinh Doanh › Khách Hàng › Theo Dõi Nhóm Khách). Các tài khoản cùng mã gốc
 * (KH005032, KH005032.1) nằm liền nhau; cột Công nợ chung gộp ô các dòng đó và cộng công nợ lại.
 * withProfit = false (không có quyền xem lợi nhuận): bỏ cột Giá vốn / Lợi nhuận / Biên lợi nhuận.
 */
export function accountSheet(
  name: string,
  rows: AccountRow[],
  withProfit: boolean,
): DlclSheet {
  const all: {
    label: string;
    format: DlclFormat;
    value: (r: AccountRow) => Value;
    profit?: boolean;
    /** Cột chung của cả nhóm tài khoản cùng mã gốc → gộp ô. */
    family?: boolean;
  }[] = [
    { label: "Mã khách", format: "text", value: (r) => r.code },
    { label: "Tên khách", format: "text", value: (r) => r.name },
    {
      label: "Người đại diện",
      format: "text",
      value: (r) => r.representative,
    },
    {
      label: "Thuộc nhóm",
      format: "text",
      value: (r) => (r.inGroup ? "Có" : "Ngoài nhóm"),
    },
    { label: "Tổng tiền hàng", format: "int", value: (r) => r.amount },
    {
      label: "Tổng tiền hàng chung",
      format: "int",
      value: (r) => r.familyAmount,
      family: true,
    },
    {
      label: "Giảm giá trên hóa đơn",
      format: "int",
      value: (r) => r.invoiceDiscount,
    },
    { label: "Tiền hàng trả", format: "int", value: (r) => r.returnAmount },
    { label: "Doanh thu thuần", format: "int", value: (r) => r.netRevenue },
    {
      label: "Doanh thu thuần chung",
      format: "int",
      value: (r) => r.familyNetRevenue,
      family: true,
    },
    { label: "Giá vốn", format: "int", value: (r) => r.cost, profit: true },
    { label: "Lợi nhuận", format: "int", value: (r) => r.profit, profit: true },
    {
      label: "Biên lợi nhuận",
      format: "pct",
      value: (r) => r.margin,
      profit: true,
    },
    { label: "Công nợ riêng", format: "int", value: (r) => r.debt },
    {
      label: "Công nợ chung",
      format: "int",
      value: (r) => r.familyDebt,
      family: true,
    },
  ];
  const cols = all.filter((c) => withProfit || !c.profit);
  const familyCols = cols.flatMap((c, i) => (c.family ? [i] : []));
  const merges: NonNullable<DlclSheet["merges"]> = [];
  const body: SheetRow[] = rows.map((r, i) => {
    const span = familySpan(rows, i);
    if (span > 1)
      for (const col of familyCols) merges.push({ row: i, col, rows: span });
    const cells = cols.map((c) => c.value(r));
    // Ô gộp chỉ giữ giá trị ở dòng đầu (dòng sau nằm dưới ô gộp).
    if (span === 0) for (const col of familyCols) cells[col] = null;
    return { cells };
  });
  const sum = (f: (r: AccountRow) => number) =>
    rows.reduce((s, r) => s + f(r), 0);
  const total: AccountRow = {
    code: "Tổng",
    name: "",
    representative: null,
    base: "",
    inGroup: true,
    amount: sum((r) => r.amount),
    invoiceDiscount: sum((r) => r.invoiceDiscount),
    returnAmount: sum((r) => r.returnAmount),
    netRevenue: sum((r) => r.netRevenue),
    cost: sum((r) => r.cost),
    profit: sum((r) => r.profit),
    margin: null,
    debt: sum((r) => r.debt),
    familyDebt: sum((r) => r.debt),
    familyNetRevenue: sum((r) => r.netRevenue),
    familyAmount: sum((r) => r.amount),
  };
  if (total.netRevenue) total.margin = total.profit / total.netRevenue;
  return {
    name,
    head: [cols.map((c) => c.label)],
    keyCols: 1,
    span: 1,
    formats: cols.map((c) => c.format),
    rows: body,
    total: rows.length
      ? cols.map((c, i) =>
          i === 0 ? "Tổng" : c.format === "text" ? null : c.value(total),
        )
      : undefined,
    merges,
  };
}

/** Số dòng liền nhau cùng mã gốc tính từ dòng i (0 = dòng nằm trong nhóm phía trên). */
export function familySpan(rows: AccountRow[], i: number): number {
  if (i > 0 && rows[i - 1].base === rows[i].base) return 0;
  let n = 1;
  while (i + n < rows.length && rows[i + n].base === rows[i].base) n++;
  return n;
}

/** Sheet "Bộ lọc": báo cáo, kỳ, cấu hình chương trình và các bộ lọc đang chọn. */
export function infoSheet(o: {
  title: string;
  period: DlclPeriod | null;
  updatedAt: string;
  program: StrategicProgram;
  filters: DlclFilters;
  options?: DlclOptions;
  columnNames?: string[];
}): DlclSheet {
  const { filters: f, program: p } = o;
  const rows: [string, string | null | undefined][] = [
    ["Báo cáo", o.title],
    ["Kỳ", periodText(o.period)],
    ["Tháng", f.months?.length ? f.months.join(", ") : "Cả năm"],
    ["Tính toán bởi", f.metric && metricTitle(f.metric)],
    ["Chương trình: nhóm khách", p.customerGroupName],
    ["Chương trình: ngành hàng", p.productType],
    ["Chương trình: thương hiệu", p.brand],
    ["Chương trình: danh mục", p.categories.join(", ")],
    ["Cột ĐLCL", f.distributorIds?.length ? o.columnNames?.join(", ") : null],
    ["Nhóm khách", f.customerType],
    [
      "Nhóm đặc biệt",
      o.options?.customerGroups.find((g) => g.id === f.customerGroupId)?.name,
    ],
    ["Tên khách cha", f.parentName],
    ["Vùng miền", f.region],
    ["Nhóm hàng", f.productGroup],
    ["Ngành hàng", f.productType],
    ["Thương hiệu", f.brand],
    ["Giai đoạn SP", f.productPhase],
    ["Tên sản phẩm", f.productName],
    ["Dữ liệu cập nhật lúc", formatDate(o.updatedAt)],
  ];
  return listSheet(
    "Bộ lọc",
    [
      { label: "Mục", format: "text" },
      { label: "Giá trị", format: "text" },
    ],
    rows.filter(([, v]) => v).map(([k, v]) => [k, v ?? null]),
  );
}

// ── Ghi file ────────────────────────────────────────────────────────────────
const THIN = { style: "thin", color: { rgb: "9CA3AF" } };
const BORDER = { top: THIN, bottom: THIN, left: THIN, right: THIN };
const FONT = { name: "Calibri", sz: 11 };
const solid = (rgb: string) => ({ patternType: "solid", fgColor: { rgb } });
const NUM_FMT: Record<DlclFormat, string | undefined> = {
  text: undefined,
  int: "#,##0",
  pct: "0.00%",
  mom: "0.00%",
  date: "dd/mm/yyyy",
};

/** YYYY-MM-DD → số thứ tự ngày của Excel (tính theo UTC để không lệch múi giờ). */
const dateSerial = (iso: string) =>
  Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 864e5);

// numFmt nằm trong style: xlsx-js-style chép cell.z vào chính object style nên không dùng z
// khi nhiều ô chung 1 style.
function bodyCell(
  v: Value | undefined,
  format: DlclFormat,
  kind: "normal" | "bold" | "total",
): CellObject | null {
  if (v === null || v === undefined || v === "") {
    if (kind !== "total") return null;
    return {
      t: "s",
      v: "",
      s: { fill: solid("FEF9C3"), border: BORDER },
    };
  }
  const mom = format === "mom" && typeof v === "number" ? momColor(v) : null;
  const s = {
    font: {
      ...FONT,
      bold: kind !== "normal",
      ...(mom && { color: { rgb: mom.replace("#", "") } }),
    },
    ...(kind === "total" && { fill: solid("FEF9C3"), border: BORDER }),
    ...(typeof v === "number" && { numFmt: NUM_FMT[format] }),
  };
  if (format === "date" && typeof v === "string" && /^\d{4}-/.test(v))
    return { t: "n", v: dateSerial(v), s: { ...s, numFmt: NUM_FMT.date } };
  return typeof v === "number" ? { t: "n", v, s } : { t: "s", v, s };
}

/** Bề rộng cột theo nội dung (số tính theo dạng đã có dấu phẩy). */
function widths(sheet: DlclSheet) {
  const len = (v: Value | undefined, f: DlclFormat) => {
    if (v === null || v === undefined) return 0;
    if (f === "date") return 10;
    if (typeof v !== "number") return v.length;
    if (f === "mom" || f === "pct") return 9;
    const n = String(Math.round(Math.abs(v))).length;
    return n + Math.floor((n - 1) / 3) + 1;
  };
  const lists = [
    ...sheet.rows.slice(0, 500).map((r) => r.cells),
    ...(sheet.total ? [sheet.total] : []),
  ];
  return sheet.formats.map((f, i) => {
    const head = sheet.head[sheet.head.length - 1][i] || sheet.head[0][i];
    const longest = lists.reduce(
      (m, cells) => Math.max(m, len(cells[i], f)),
      head.length,
    );
    return { wch: Math.min(60, Math.max(10, longest + 2)) };
  });
}

function buildSheet(
  sheet: DlclSheet,
  encode: (c: { r: number; c: number }) => string,
): WorkSheet {
  const ws: WorkSheet = {};
  const nCols = sheet.formats.length;
  const nHead = sheet.head.length;
  sheet.head.forEach((cells, r) =>
    cells.forEach((v, c) => {
      ws[encode({ r, c })] = {
        t: "s",
        v,
        s: {
          font: { ...FONT, bold: true },
          fill: solid("E5E7EB"),
          border: BORDER,
          alignment: { horizontal: "center", vertical: "center" },
        },
      };
    }),
  );
  const put = (
    cells: Value[],
    r: number,
    kind: "normal" | "bold" | "total",
  ) => {
    for (let c = 0; c < nCols; c++) {
      const cell = bodyCell(cells[c], sheet.formats[c], kind);
      if (cell) ws[encode({ r, c })] = cell;
    }
  };
  sheet.rows.forEach((row, i) =>
    put(row.cells, nHead + i, row.bold ? "bold" : "normal"),
  );
  const bodyEnd = nHead + sheet.rows.length;
  if (sheet.total) put(sheet.total, bodyEnd, "total");

  const lastRow = bodyEnd - (sheet.total ? 0 : 1);
  ws["!ref"] = `A1:${encode({ r: Math.max(lastRow, 0), c: nCols - 1 })}`;
  ws["!cols"] = widths(sheet);
  const merges: { s: { r: number; c: number }; e: { r: number; c: number } }[] =
    [];
  if (nHead === 2) {
    for (let c = 0; c < sheet.keyCols; c++)
      merges.push({ s: { r: 0, c }, e: { r: 1, c } });
    for (let c = sheet.keyCols; c < nCols; c += sheet.span)
      merges.push({ s: { r: 0, c }, e: { r: 0, c: c + sheet.span - 1 } });
  }
  for (const m of sheet.merges ?? []) {
    const r = nHead + m.row;
    merges.push({ s: { r, c: m.col }, e: { r: r + m.rows - 1, c: m.col } });
    const cell = ws[encode({ r, c: m.col })] as CellObject | undefined;
    if (cell) cell.s = { ...(cell.s ?? {}), alignment: { vertical: "center" } };
  }
  if (merges.length) ws["!merges"] = merges;
  if (sheet.rows.some((r) => r.child)) {
    ws["!rows"] = [
      ...sheet.head.map(() => ({})),
      ...sheet.rows.map((r) => (r.child ? { level: 1 } : {})),
    ];
    // Nút thu gọn nằm ở hàng cha (phía trên hàng con).
    (ws as WorkSheet & { "!outline"?: { above: boolean } })["!outline"] = {
      above: true,
    };
  }
  if (sheet.filter && sheet.rows.length)
    ws["!autofilter"] = {
      ref: `A${nHead}:${encode({ r: bodyEnd - 1, c: nCols - 1 })}`,
    };
  return ws;
}

/** Ghi các sheet ra file .xlsx. Nạp thư viện khi bấm nút. */
export async function writeDlclExcel(fileBase: string, sheets: DlclSheet[]) {
  const mod = await import("xlsx-js-style");
  const XLSX = mod.default ?? mod;
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(s, XLSX.utils.encode_cell),
      s.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31),
    );
  }
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  XLSX.writeFile(
    wb,
    `${fileBase}_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.xlsx`,
    { compression: true },
  );
}
