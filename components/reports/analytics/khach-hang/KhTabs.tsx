"use client";

import { useState } from "react";
import { FilterSearchableSelect } from "@/components/ui/filters";
import type { AnalyticsMetric } from "@/lib/api/analytics-reports";
import type { KhFilters } from "@/lib/api/analytics-khach-hang";
import {
  useKhFilterOptions,
  useKhNewCustomers,
  useKhRepeat,
  useKhWeekly,
} from "@/lib/hooks/useAnalyticsKhachHang";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import { KhFilterBar } from "./KhFilterBar";
import { KhNewCustomersView } from "./KhNewCustomersView";
import { KhRepeatView } from "./KhRepeatView";
import { KhWeeklyView } from "./KhWeeklyView";
import { KhPeriodNote, KhStatus, UpdatedAt } from "./KhCharts";

// Các trang của Phân tích › Khách Hàng dùng làm tab trong Kinh Doanh › Khách Hàng: mỗi tab
// tự giữ bộ lọc riêng (như các tab ĐLCL), không phụ thuộc khung báo cáo / route.

/** Giá vốn / lợi nhuận: cùng quyền với các mục lợi nhuận của Kinh Doanh. */
const PROFIT_PERM = "reports:analytics_management";

const thisMonth = (): KhFilters => {
  const now = new Date();
  return { year: now.getFullYear(), months: [now.getMonth() + 1] };
};

/** Tab VIP / Key PerSale: % WoW theo khách cha + bảng theo tuần (mặc định tháng hiện tại). */
export function KhWeeklyTab({ kind }: { kind: "vip" | "key" }) {
  const [filters, setFilters] = useState<KhFilters>(thisMonth);
  const [week, setWeek] = useState<number | undefined>();
  const [metric, setMetric] = useState<AnalyticsMetric>("amount");
  const { data: options } = useKhFilterOptions();
  const { data, isLoading, isFetching, error } = useKhWeekly(kind, {
    ...filters,
    week,
    metric,
  });

  return (
    <>
      <KhFilterBar
        filters={filters}
        onChange={(f) => {
          setFilters(f);
          setWeek(undefined);
        }}
        options={options}
        metric={metric}
        onMetricChange={setMetric}
        extra={
          <>
            <div className="w-56">
              <FilterSearchableSelect
                options={(data?.weekOptions ?? []).map((w) => ({
                  value: String(w.wk),
                  label: w.label,
                }))}
                value={week ? String(week) : ""}
                onChange={(v) => setWeek(v ? Number(v) : undefined)}
                placeholder="Chọn tuần: Tất cả"
              />
            </div>
            <KhPeriodNote fetching={isFetching} period={data?.period} />
          </>
        }
      />
      <KhStatus
        error={error}
        loading={isLoading || !data}
        noPeriod={!!data && !data.period}
        year={filters.year}>
        {data?.period && (
          <>
            <KhWeeklyView data={data} kind={kind} metric={metric} />
            <UpdatedAt at={data.updatedAt} />
          </>
        )}
      </KhStatus>
    </>
  );
}

/** Tab Khách mới: khách cha mua lần đầu + tình hình mới / quay lại / tái kích hoạt theo tháng. */
export function KhNewCustomersTab() {
  const [filters, setFilters] = useState<KhFilters>({
    year: new Date().getFullYear(),
  });
  const { data: options } = useKhFilterOptions();
  const { data, isLoading, isFetching, error } = useKhNewCustomers(filters);
  const { has } = useReportAccess();

  return (
    <>
      <KhFilterBar
        filters={filters}
        onChange={setFilters}
        options={options}
        extra={
          <KhPeriodNote
            fetching={isFetching}
            period={data?.period}
            compare={data?.compareRange}
          />
        }
      />
      <KhStatus
        error={error}
        loading={isLoading || !data}
        noPeriod={!!data && !data.period}
        year={filters.year}>
        {data?.period && (
          <>
            <KhNewCustomersView data={data} withProfit={has(PROFIT_PERM)} />
            <UpdatedAt at={data.updatedAt} />
          </>
        )}
      </KhStatus>
    </>
  );
}

/** Phần trên của tab Repeat: tỷ lệ giữ chân (cần đúng 1 tháng, mặc định tháng hiện tại). */
export function KhRetentionTab() {
  const [filters, setFilters] = useState<KhFilters>(thisMonth);
  const { data: options } = useKhFilterOptions();
  const { data, isLoading, isFetching, error } = useKhRepeat(filters);

  return (
    <>
      <KhFilterBar
        filters={filters}
        onChange={setFilters}
        options={options}
        singleMonth
        strip={false}
        extra={
          <KhPeriodNote
            fetching={isFetching}
            period={data?.month}
            compare={
              data?.month
                ? { from: data.month.prevFrom, to: data.month.prevTo }
                : null
            }
          />
        }
      />
      <KhStatus
        error={error}
        loading={isLoading || !data}
        noPeriod={!!data && !data.month}
        year={filters.year}>
        {data?.month && (
          <>
            <KhRepeatView data={data} />
            <UpdatedAt at={data.updatedAt} />
          </>
        )}
      </KhStatus>
    </>
  );
}
