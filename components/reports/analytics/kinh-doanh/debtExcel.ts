import {
  DEBT_STATUS_OPTIONS,
  type DebtStatusFilter,
} from "@/lib/api/analytics-reports";
import {
  KD_NO_REP,
  KD_NO_REP_LABEL,
  type KdCustomerOption,
  type KdDebtRow,
  type KdDebtSummary,
  type KdFilters,
  type KdOptions,
} from "@/lib/api/analytics-kinh-doanh";
import { describeDebtRule, type DebtRuleType } from "@/lib/api/debt-tracking";
import { formatDate } from "@/lib/utils";
import { listSheet, type DlclSheet } from "../khach-hang-dlcl/dlclExcel";
import { salesScopeInfo } from "./SalesScopeRow";

// Xuất Excel phần công nợ của dải CustomerStrip: thẻ Công nợ khách hàng (số tổng hợp) và bảng
// Chi tiết công nợ (1 dòng / khách), kèm sheet "Bộ lọc".

export const debtStatusLabel = (s: DebtStatusFilter | null) =>
  DEBT_STATUS_OPTIONS.find((o) => o.value === s)?.label ?? "";

/** Hạn nợ dạng chữ, vd. "Nợ theo ngày (30 ngày)"; khách chưa đặt hạn nợ thì để trống. */
export function debtRuleText(policy: KdDebtRow["policy"]) {
  if (!policy) return "";
  const { label, detail } = describeDebtRule({
    debtRuleType: policy.ruleType as DebtRuleType,
    creditLimit: policy.creditLimit,
    termDays: policy.termDays,
    paymentScheduleDays: policy.scheduleDays,
  });
  return detail ? `${label} (${detail})` : label;
}

/** Ngày Việt Nam (yyyy-MM-dd) của mốc giờ ISO. */
export const vnDay = (iso: string) =>
  new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);

/** Thẻ Công nợ khách hàng. */
export function debtSummarySheet(d: KdDebtSummary): DlclSheet {
  return listSheet(
    "Công nợ khách hàng",
    [
      { label: "Chỉ tiêu", format: "text" },
      { label: "Số khách", format: "int" },
      { label: "Số tiền", format: "int" },
    ],
    [
      ["Tổng công nợ (đã trừ khách trả trước)", null, d.total],
      ["Khách còn nợ", d.owingCustomers, d.total - d.prepaid],
      ["Khách trả trước (công nợ âm)", null, d.prepaid],
      ["Cần thanh toán ngay", null, d.required],
      ["Khách quá hạn (gồm khách vượt hạn mức)", d.overdueCustomers, null],
      ["Quá hạn theo hóa đơn", null, d.overdue],
      ["Vượt hạn mức nợ", null, d.overLimit],
      ["Đến hạn", d.dueCustomers, d.due],
      ["Chưa đặt hạn nợ", d.noTermCustomers, d.noTerm],
    ],
  );
}

/** Bảng Chi tiết công nợ: đủ mọi dòng (không theo trang đang xem). */
export function debtDetailSheet(
  rows: KdDebtRow[],
  totals: KdDebtRow,
): DlclSheet {
  const cells = (r: KdDebtRow) => [
    r.base,
    r.name,
    r.groups,
    r.debt,
    r.required || null,
    r.overdue || null,
    r.due || null,
    r.overLimit || null,
    r.maxDaysOverdue || null,
    debtStatusLabel(r.status),
    debtRuleText(r.policy),
    r.salePic,
    r.lastPayment && vnDay(r.lastPayment.date),
    r.lastPayment?.amount ?? null,
  ];
  return {
    ...listSheet(
      "Chi tiết công nợ",
      [
        { label: "Mã khách", format: "text" },
        { label: "Tên khách", format: "text" },
        { label: "Nhóm khách hàng", format: "text" },
        { label: "Công nợ", format: "int" },
        { label: "Cần thanh toán", format: "int" },
        { label: "Quá hạn HĐ", format: "int" },
        { label: "Đến hạn HĐ", format: "int" },
        { label: "Vượt hạn mức", format: "int" },
        { label: "Số ngày quá hạn", format: "int" },
        { label: "Tình trạng", format: "text" },
        { label: "Hạn nợ", format: "text" },
        { label: "Sale phụ trách", format: "text" },
        { label: "Ngày thanh toán gần nhất", format: "date" },
        { label: "Số tiền thanh toán gần nhất", format: "int" },
      ],
      rows.map(cells),
    ),
    total: cells(totals),
    filter: true,
  };
}

/** Sheet "Bộ lọc": chỉ các bộ lọc có tác dụng với công nợ (khách / người bán). */
export function debtInfoSheet(o: {
  title: string;
  updatedAt: string;
  filters: KdFilters;
  options?: KdOptions;
  customers?: KdCustomerOption[];
  /** Ô tìm của bảng Chi tiết công nợ. */
  search?: string;
}): DlclSheet {
  const { filters: f, options } = o;
  const picked = [
    ...salesScopeInfo(f, options, o.customers),
    [
      "Nhóm khách (theo trang)",
      f.customerGroupId &&
        (options?.customerTypeGroups?.find((g) => g.id === f.customerGroupId)
          ?.name ??
          String(f.customerGroupId)),
    ],
    [
      "Người đại diện",
      f.representatives
        ?.map((v) => (v === KD_NO_REP ? KD_NO_REP_LABEL : v))
        .join(", "),
    ],
    ["Tìm mã / tên khách / nhóm / sale", o.search],
  ].filter((x): x is [string, string] => !!x[1]);
  return listSheet(
    "Bộ lọc",
    [
      { label: "Mục", format: "text" },
      { label: "Giá trị", format: "text" },
    ],
    [
      ["Báo cáo", o.title],
      ...(picked.length ? picked : [["Bộ lọc khách", "Tất cả khách"]]),
      ["Dữ liệu cập nhật lúc", formatDate(o.updatedAt)],
      [
        "Ghi chú",
        "Công nợ là số hiện tại, không theo kỳ và không theo bộ lọc hàng. Mỗi khách gộp tài khoản chính và phụ cùng mã gốc.",
      ],
    ],
  );
}
