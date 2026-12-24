"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, Search } from "lucide-react";
import {
  KD_NO_REP,
  KD_NO_REP_LABEL,
  type AccountRow,
  type CustomerSectionData,
  type KdFilters,
} from "@/lib/api/analytics-kinh-doanh";
import { CodeLink } from "@/components/shared/CodeLink";
import { formatNumber } from "@/lib/utils";
import { FilterMultiSelect } from "@/components/ui/filters";
import { Panel } from "../shared/AnalyticsCharts";
import { AnalyticsTable, type AnalyticsColumn } from "../shared/AnalyticsTable";
import {
  accountSheet,
  familySpan,
  listSheet,
  writeDlclExcel,
} from "../khach-hang-dlcl/dlclExcel";
import { numText, pctText } from "../khach-hang-dlcl/dlclFormat";
import { ErrorBox, Skeleton, UpdatedAt, ViewTabs } from "./KdUi";
import { salesScopeInfo } from "./SalesScopeRow";
import {
  useKdOptions,
  useKdSelectedCustomers,
} from "@/lib/hooks/useAnalyticsKinhDoanh";

/** 1 tab con của Theo Dõi Nhóm Khách = 1 nhóm khách trong customer_groups. */
export interface AccountGroupTab {
  /** Khoá trên URL (?view=): buon / chuoi / le. */
  key: string;
  label: string;
  id: number;
}

const num = (
  key: keyof AccountRow,
  label: string,
  extra: Partial<AnalyticsColumn<AccountRow>> = {},
): AnalyticsColumn<AccountRow> => ({
  key,
  label,
  align: "right",
  value: (r) => r[key],
  format: (v) => numText(v as number | null),
  ...extra,
});

const fmtDay = (iso: string) => iso.split("-").reverse().join("/");

/**
 * Kinh Doanh › Khách Hàng › Theo Dõi Nhóm Khách: 3 tab con Khách buôn / Khách chuỗi / Khách lẻ (lấy
 * thẳng từ customer_groups) → doanh số · lợi nhuận · công nợ theo tài khoản của nhóm đang xem. Tài khoản chính và tài khoản phụ cùng mã gốc (KH005032, KH005032.1) nằm liền
 * nhau: công nợ riêng từng dòng, cột Công nợ chung gộp ô các dòng đó và cộng công nợ lại.
 * withProfit = false (không có quyền Quản trị): ẩn Giá vốn / Lợi nhuận / Biên lợi nhuận.
 */
export function AccountSection({
  filters,
  groups,
  group,
  onGroupChange,
  data,
  error,
  isFetching,
  withProfit,
}: {
  /** Bộ lọc chung của trang (kỳ, phạm vi loại hàng, bộ lọc hàng). */
  filters: KdFilters;
  /** Các tab con (rỗng = danh sách nhóm đang tải). */
  groups: AccountGroupTab[];
  /** Tab con đang xem. */
  group?: AccountGroupTab;
  onGroupChange: (key: string) => void;
  data?: CustomerSectionData;
  error?: unknown;
  /** Đang tải theo bộ lọc mới: số trên màn hình còn là của bộ lọc cũ → khóa nút xuất. */
  isFetching?: boolean;
  withProfit: boolean;
}) {
  const groupId = group?.id;
  const groupName = group?.label;
  const { data: kdOptions } = useKdOptions();
  const customers = useKdSelectedCustomers(filters.customerIds);
  const [search, setSearch] = useState("");
  const [reps, setReps] = useState<string[]>([]);
  const all = useMemo(() => data?.accounts ?? [], [data]);

  // Ô Người đại diện: các người đại diện có trong nhóm đang xem + "chưa có người đại diện".
  const repOptions = useMemo(() => {
    const names = [
      ...new Set(all.map((r) => r.representative).filter(Boolean)),
    ] as string[];
    return [
      ...names
        .sort((a, b) => a.localeCompare(b, "vi"))
        .map((n) => ({ value: n, label: n })),
      ...(all.some((r) => !r.representative)
        ? [{ value: KD_NO_REP, label: KD_NO_REP_LABEL }]
        : []),
    ];
  }, [all]);
  // Bỏ người đại diện không còn trong nhóm (vd sau khi đổi tab con).
  const repSel = useMemo(
    () => reps.filter((v) => repOptions.some((o) => o.value === v)),
    [reps, repOptions],
  );

  // Tìm theo mã / tên / người đại diện + ô Người đại diện: giữ nguyên cả nhóm tài khoản cùng mã gốc
  // để không tách cặp chính / phụ.
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s && !repSel.length) return all;
    const hit = new Set(
      all
        .filter(
          (r) =>
            (!s ||
              r.code.toLowerCase().includes(s) ||
              r.name.toLowerCase().includes(s) ||
              !!r.representative?.toLowerCase().includes(s)) &&
            (!repSel.length || repSel.includes(r.representative ?? KD_NO_REP)),
        )
        .map((r) => r.base),
    );
    return all.filter((r) => hit.has(r.base));
  }, [all, search, repSel]);

  const columns: AnalyticsColumn<AccountRow>[] = [
    {
      key: "code",
      label: "Mã khách",
      format: (_v, r) =>
        r.base ? <CodeLink entity="customer" code={r.code} /> : "",
    },
    {
      key: "name",
      label: "Tên khách",
      format: (_v, r) => (
        <span className="inline-flex items-center gap-1.5">
          {r.name}
          {!r.inGroup && r.base && (
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700 whitespace-nowrap">
              Ngoài nhóm
            </span>
          )}
        </span>
      ),
    },
    {
      key: "representative",
      label: "Người đại diện",
      format: (v) => (v as string | null) ?? "",
    },
    num("amount", "Tổng tiền hàng"),
    num("familyAmount", "Tổng tiền hàng chung", {
      rowSpan: (_r, i) => familySpan(rows, i),
    }),
    num("invoiceDiscount", "Giảm giá trên hóa đơn"),
    num("returnAmount", "Tiền hàng trả"),
    num("netRevenue", "Doanh thu thuần"),
    num("familyNetRevenue", "Doanh thu thuần chung", {
      rowSpan: (_r, i) => familySpan(rows, i),
    }),
    ...(withProfit
      ? [
          num("cost", "Giá vốn"),
          num("profit", "Lợi nhuận"),
          num("margin", "Biên lợi nhuận", {
            format: (v: unknown) => pctText(v as number | null),
          }),
        ]
      : []),
    num("debt", "Công nợ riêng"),
    num("familyDebt", "Công nợ chung", {
      rowSpan: (_r, i) => familySpan(rows, i),
    }),
  ];

  const sum = (f: (r: AccountRow) => number) =>
    rows.reduce((s, r) => s + f(r), 0);
  const netRevenue = sum((r) => r.netRevenue);
  const profit = sum((r) => r.profit);
  const debt = sum((r) => r.debt);
  const totals: AccountRow | null = rows.length
    ? {
        code: "",
        name: "",
        representative: null,
        base: "",
        inGroup: true,
        amount: sum((r) => r.amount),
        invoiceDiscount: sum((r) => r.invoiceDiscount),
        returnAmount: sum((r) => r.returnAmount),
        netRevenue,
        cost: sum((r) => r.cost),
        profit,
        margin: netRevenue ? profit / netRevenue : null,
        debt,
        familyDebt: debt,
        familyNetRevenue: netRevenue,
        familyAmount: sum((r) => r.amount),
      }
    : null;

  const exportExcel = async () => {
    if (!data?.period) return;
    const title = withProfit
      ? "Doanh số - lợi nhuận - công nợ"
      : "Doanh số - công nợ";
    const info: [string, string | null | undefined][] = [
      ["Báo cáo", "Kinh Doanh › Khách Hàng › Theo Dõi Nhóm Khách"],
      ["Nhóm khách", groupName],
      ["Kỳ", `${fmtDay(data.period.from)} – ${fmtDay(data.period.to)}`],
      ["Tháng", filters.months?.length ? filters.months.join(", ") : "Cả năm"],
      [
        "Phạm vi loại hàng",
        filters.productTypes?.length
          ? filters.productTypes.join(", ")
          : "Mọi loại hàng",
      ],
      [
        "Khách / NV nội bộ",
        filters.excludeInternal === false ? "Gồm nội bộ" : "Bỏ nội bộ",
      ],
      ...salesScopeInfo(filters, kdOptions, customers),
      ["Thương hiệu", filters.brands?.join(", ")],
      ["Danh mục hàng", filters.categories?.join(", ")],
      ["Mã hàng", filters.productCodes?.join(", ")],
      [
        "Người đại diện",
        repSel.map((v) => (v === KD_NO_REP ? KD_NO_REP_LABEL : v)).join(", "),
      ],
      ["Tìm mã / tên / người đại diện", search.trim() || null],
      [
        "Ghi chú",
        "Công nợ là số hiện tại, không theo kỳ. Công nợ chung = cộng các tài khoản cùng mã gốc.",
      ],
    ];
    try {
      await writeDlclExcel(
        `theo-doi-${group?.key ?? "nhom-khach"}-${filters.year}`,
        [
          accountSheet(title, rows, withProfit),
          listSheet(
            "Bộ lọc",
            [
              { label: "Mục", format: "text" },
              { label: "Giá trị", format: "text" },
            ],
            info.filter(([, v]) => v).map(([k, v]) => [k, v ?? null]),
          ),
        ],
      );
      toast.success("Xuất file thành công");
    } catch (e) {
      toast.error((e as Error).message || "Không xuất được file");
    }
  };

  // accounts = null: số của lúc chưa chọn nhóm (dữ liệu cũ giữ tạm khi đổi bộ lọc) → coi như đang tải.
  const loaded = !!data && (!data.period || !!data.accounts);
  const ready = !!groupId && loaded && !!data?.period && !error;

  return (
    <Panel
      title={
        withProfit
          ? "Doanh Số · Lợi Nhuận · Công Nợ Theo Tài Khoản"
          : "Doanh Số · Công Nợ Theo Tài Khoản"
      }
      subtitle="Khách trong nhóm và tài khoản cùng mã gốc (tài khoản chính / phụ) nằm liền nhau">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {group && (
            <ViewTabs
              value={group.key}
              onChange={onGroupChange}
              options={groups}
            />
          )}
          <div className="relative w-80 max-w-full">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="w-full border rounded-lg pl-8 pr-2.5 py-1.5 text-[13px] outline-none focus:border-[var(--dt-primary)]"
              placeholder="Tìm mã / tên khách / người đại diện"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              disabled={!ready}
            />
          </div>
          <div className="w-64">
            <FilterMultiSelect
              options={repOptions}
              values={repSel}
              onChange={setReps}
              placeholder="Người đại diện: Tất cả"
              multiLabel={(n) => `${n} người đại diện`}
            />
          </div>
          <div className="flex-1" />
          {ready && (
            <span
              className="text-[12.5px]"
              style={{ color: "var(--dt-text-muted)" }}>
              {formatNumber(rows.length)} tài khoản
            </span>
          )}
          <button
            type="button"
            onClick={exportExcel}
            disabled={!ready || !rows.length || isFetching}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12.5px] font-medium hover:bg-gray-50 disabled:opacity-40"
            style={{
              borderColor: "var(--dt-border)",
              color: "var(--dt-text-secondary)",
            }}>
            <Download className="w-3.5 h-3.5" /> Xuất Excel
          </button>
        </div>

        {error ? (
          <ErrorBox error={error} />
        ) : !groupId || !data || !loaded ? (
          <Skeleton blocks={1} />
        ) : !data.period ? (
          <div
            className="p-8 text-center text-[13px]"
            style={{ color: "var(--dt-text-muted)" }}>
            Kỳ đã chọn chưa có ngày nào.
          </div>
        ) : (
          <>
            <AnalyticsTable
              columns={columns}
              rows={rows}
              totals={totals}
              rowKey={(r) => r.code}
              maxHeight={620}
              empty={
                search.trim()
                  ? "Không có tài khoản nào khớp"
                  : "Nhóm khách chưa có khách nào đang hoạt động"
              }
            />
            <p
              className="text-[12px]"
              style={{ color: "var(--dt-text-muted)" }}>
              Doanh số và lợi nhuận tính theo kỳ và bộ lọc phía trên. Doanh thu
              thuần = tiền hàng − giảm giá trên hóa đơn − tiền hàng trả. Công nợ
              là số hiện tại, không theo kỳ; công nợ chung cộng các tài khoản
              cùng mã gốc (ví dụ KH005032 và KH005032.1). Dòng “Ngoài nhóm” là
              tài khoản cùng mã gốc không nằm trong nhóm khách đã chọn.
            </p>
            <UpdatedAt at={data.updatedAt} />
          </>
        )}
      </div>
    </Panel>
  );
}
