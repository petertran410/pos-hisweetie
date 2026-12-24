"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { toast } from "sonner";
import type { DebtStatusFilter } from "@/lib/api/analytics-reports";
import type {
  DkUnit,
  KdDebtRow,
  KdFilters,
} from "@/lib/api/analytics-kinh-doanh";
import {
  useKdDebtRows,
  useKdDebtSummary,
  useKdKeyCustomers,
  useKdOptions,
  useKdSelectedCustomers,
} from "@/lib/hooks/useAnalyticsKinhDoanh";
import { usePageSize } from "@/lib/hooks/usePageSize";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import { ExportButton, PagedTable } from "../ke-toan/KeToanShared";
import { writeDlclExcel, type DlclSheet } from "../khach-hang-dlcl/dlclExcel";
import { Panel } from "../shared/AnalyticsCharts";
import type { AnalyticsColumn } from "../shared/AnalyticsTable";
import { ErrorBox, Skeleton, StatCard } from "./KdUi";
import { C, fmtDate, full, int, signedPct, tyTrieu } from "./kdFormat";
import { FullMoney, Money } from "@/components/reports/Money";
import {
  debtDetailSheet,
  debtInfoSheet,
  debtRuleText,
  debtStatusLabel,
  debtSummarySheet,
  vnDay,
} from "./debtExcel";
import { DEBT_PERM } from "./SalesScopeRow";

const STATUS_COLOR: Record<DebtStatusFilter, string> = {
  OVERDUE: C.warn,
  DUE: C.amber,
  NORMAL: C.ok,
  NO_TERM: C.muted,
};

/** Ghi file Excel công nợ: sheet số liệu + sheet "Bộ lọc" theo bộ lọc đang chọn. */
function useDebtExport(filters: KdFilters) {
  const { data: options } = useKdOptions();
  const customers = useKdSelectedCustomers(filters.customerIds);
  return async (
    fileBase: string,
    title: string,
    sheet: DlclSheet,
    updatedAt: string,
    search?: string,
  ) => {
    await writeDlclExcel(fileBase, [
      sheet,
      debtInfoSheet({ title, updatedAt, filters, options, customers, search }),
    ]);
    toast.success("Xuất file thành công");
  };
}

/**
 * Dải "Công nợ khách hàng" + "Số khách key" dưới thanh lọc của mọi trang Kinh Doanh, chạy theo bộ
 * lọc của trang; bấm "Chi tiết công nợ" để mở bảng theo từng khách. Phần công nợ cần quyền báo cáo
 * Công nợ khách hàng; xuất Excel cần thêm quyền xuất của nhóm báo cáo Khách hàng.
 * dk: BC Định Kì (kỳ = tuần / tháng / quý / năm chứa ngày mốc).
 */
export function CustomerStrip({
  filters,
  dk,
}: {
  filters: KdFilters;
  dk?: { unit: DkUnit; refDate?: string };
}) {
  const [open, setOpen] = useState(false);
  const access = useReportAccess();
  const canDebt = access.has(DEBT_PERM);
  const canExport = access.canExport("khach-hang");
  const exportDebt = useDebtExport(filters);
  const debt = useKdDebtSummary(filters, canDebt);
  const key = useKdKeyCustomers(filters, dk);
  const d = debt.data;
  const k = key.data;

  return (
    <>
      <div className={`grid gap-3 ${canDebt ? "md:grid-cols-2" : ""}`}>
        {canDebt && (
          <StatCard
            label={
              <div className="flex items-center gap-2">
                <span className="flex-1">Công nợ khách hàng (hiện tại)</span>
                {canExport && (
                  <ExportButton
                    link
                    disabled={!d || !!debt.error || debt.isFetching}
                    onExport={async () => {
                      if (d)
                        await exportDebt(
                          "cong-no-khach-hang",
                          "Công nợ khách hàng",
                          debtSummarySheet(d),
                          d.updatedAt,
                        );
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setOpen((v) => !v)}
                  aria-expanded={open}
                  className="inline-flex items-center gap-1 font-medium px-2 py-0.5 rounded-md hover:bg-gray-50"
                  style={{ color: "var(--dt-primary)" }}>
                  Chi tiết công nợ
                  {open ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            }
            value={
              debt.error ? (
                "—"
              ) : d ? (
                <Money card v={d.total} fmt={tyTrieu} />
              ) : (
                "…"
              )
            }
            sub={
              debt.error ? (
                <span style={{ color: C.warn }}>Không tải được công nợ</span>
              ) : d ? (
                <>
                  {int(d.owingCustomers)} khách còn nợ · cần thanh toán{" "}
                  {tyTrieu(d.required)} ·{" "}
                  <span
                    style={{ color: d.overdueCustomers > 0 ? C.warn : C.ok }}>
                    {int(d.overdueCustomers)} khách quá hạn
                  </span>{" "}
                  · {int(d.dueCustomers)} khách đến hạn
                  <FullMoney of={d.required} fmt={tyTrieu} />
                </>
              ) : (
                "Đang tải…"
              )
            }
          />
        )}
        <StatCard
          label="Số khách key có mua trong kỳ"
          value={key.error ? "—" : !k ? "…" : k.period ? int(k.bought) : "0"}
          sub={
            key.error ? (
              <span style={{ color: C.warn }}>Không tải được số khách key</span>
            ) : !k ? (
              "Đang tải…"
            ) : k.period ? (
              <>
                trên tổng {int(k.total)} khách key
                {k.growth !== null && (
                  <>
                    {" "}
                    ·{" "}
                    <span style={{ color: k.growth < 0 ? C.warn : C.ok }}>
                      {signedPct(k.growth)}
                    </span>{" "}
                    so với {k.compareLabel ?? "kỳ trước"} ({int(k.previous)}{" "}
                    khách)
                  </>
                )}
              </>
            ) : (
              "Kỳ đã chọn chưa có ngày nào"
            )
          }
        />
      </div>
      {canDebt && open && (
        <DebtDetailPanel filters={filters} canExport={canExport} />
      )}
    </>
  );
}

/** Bảng Chi tiết công nợ: 1 dòng / khách (gộp tài khoản chính + phụ), nợ nhiều đứng trước. */
function DebtDetailPanel({
  filters,
  canExport,
}: {
  filters: KdFilters;
  canExport: boolean;
}) {
  const { data, error, isFetching } = useKdDebtRows(filters);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = usePageSize("kdChiTietCongNoPageSize");
  const exportDebt = useDebtExport(filters);
  const list = data?.rows;
  // Luôn trả mảng mới: đổi ô tìm (kể cả xóa trắng) thì PagedTable về trang 1.
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (list ?? []).filter(
      (r) =>
        !s ||
        [r.base, r.name, r.groups, r.salePic].some((v) =>
          v?.toLowerCase().includes(s),
        ),
    );
  }, [list, search]);
  const sum = (f: (r: KdDebtRow) => number) =>
    rows.reduce((n, r) => n + f(r), 0);
  const totals: KdDebtRow = {
    base: "Tổng",
    name: "",
    groups: null,
    debt: sum((r) => r.debt),
    required: sum((r) => r.required),
    overdue: sum((r) => r.overdue),
    due: sum((r) => r.due),
    overLimit: sum((r) => r.overLimit),
    maxDaysOverdue: 0,
    status: null,
    policy: null,
    salePic: null,
    lastPayment: null,
  };
  const money = (v: unknown) => (v ? full(Number(v)) : "");
  const columns: AnalyticsColumn<KdDebtRow>[] = [
    { key: "base", label: "Mã khách" },
    {
      key: "name",
      label: "Tên khách",
      format: (v) => <div className="min-w-[220px]">{v as string}</div>,
    },
    {
      key: "groups",
      label: "Nhóm khách hàng",
      format: (v) => (
        <div className="max-w-[260px] truncate" title={(v as string) ?? ""}>
          {(v as string) ?? ""}
        </div>
      ),
    },
    {
      key: "debt",
      label: "Công nợ",
      align: "right",
      format: (v) => full(Number(v)),
    },
    {
      key: "required",
      label: "Cần thanh toán",
      align: "right",
      format: money,
      color: () => C.warn,
    },
    { key: "overdue", label: "Quá hạn HĐ", align: "right", format: money },
    { key: "due", label: "Đến hạn HĐ", align: "right", format: money },
    {
      key: "overLimit",
      label: "Vượt hạn mức",
      align: "right",
      format: money,
    },
    {
      key: "maxDaysOverdue",
      label: "Số ngày quá hạn",
      align: "right",
      format: (v) => (v ? int(Number(v)) : ""),
    },
    {
      key: "status",
      label: "Tình trạng",
      format: (v) => debtStatusLabel(v as DebtStatusFilter | null),
      color: (v) => (v ? STATUS_COLOR[v as DebtStatusFilter] : undefined),
    },
    {
      key: "policy",
      label: "Hạn nợ",
      format: (_, r) =>
        r.policy && (
          <div className="min-w-[180px]">{debtRuleText(r.policy)}</div>
        ),
    },
    { key: "salePic", label: "Sale phụ trách" },
    {
      key: "lastPayment",
      label: "Thanh toán gần nhất",
      align: "right",
      format: (_, r) =>
        r.lastPayment
          ? `${full(r.lastPayment.amount)} · ${fmtDate(vnDay(r.lastPayment.date))}`
          : "",
    },
  ];

  return (
    <Panel
      title="Chi tiết công nợ"
      subtitle="Công nợ hiện tại, không theo kỳ và không theo bộ lọc hàng. Mỗi dòng gộp tài khoản chính và phụ (KH005032, KH005032.1); số âm là khách trả trước. Tình trạng Quá hạn gồm cả khách vượt hạn mức nợ. Lọc theo người bán lấy khách từng mua của người bán đó."
      right={
        <div className="flex flex-wrap items-center justify-end gap-2 md:shrink-0">
          <div className="relative w-72 max-w-full">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="w-full border rounded-lg pl-8 pr-2.5 py-1.5 text-[13px] outline-none focus:border-[var(--dt-primary)]"
              placeholder="Tìm mã / tên khách / nhóm / sale"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {canExport && (
            <ExportButton
              disabled={!data || !!error || isFetching || !rows.length}
              onExport={async () => {
                if (data)
                  await exportDebt(
                    "chi-tiet-cong-no",
                    "Chi tiết công nợ",
                    debtDetailSheet(rows, totals),
                    data.updatedAt,
                    search.trim(),
                  );
              }}
            />
          )}
        </div>
      }>
      {error ? (
        <ErrorBox error={error} />
      ) : !data ? (
        <Skeleton blocks={1} />
      ) : (
        <PagedTable
          columns={columns}
          rows={rows}
          totals={rows.length ? totals : null}
          rowKey={(r) => r.base}
          pageSize={limit}
          onPageSizeChange={setLimit}
          unit="khách"
          empty="Không có khách nào khớp bộ lọc"
        />
      )}
    </Panel>
  );
}
