"use client";

import { toast } from "sonner";
import {
  analyticsDlclApi,
  type DetailTable,
  type DlclFilters,
  type DlclOptions,
  type DlclPage,
  type DlclPeriod,
  type StrategicProgram,
} from "@/lib/api/analytics-khach-hang-dlcl";
import {
  useKdOptions,
  useKdSelectedCustomers,
} from "@/lib/hooks/useAnalyticsKinhDoanh";
import { formatNumber } from "@/lib/utils";
import { ExportMenu } from "@/components/reports/ExportMenu";
import { salesScopeInfo } from "../kinh-doanh/SalesScopeRow";
import { infoSheet, writeDlclExcel, type DlclSheet } from "./dlclExcel";

interface ExportableReport {
  period: DlclPeriod | null;
  updatedAt: string;
  program: StrategicProgram;
  detail?: DetailTable | null;
  columns?: { name: string }[];
}

/**
 * Nút "Xuất Excel" của các trang ĐLCL: xuất mọi bảng / biểu đồ theo bộ lọc đang chọn.
 * Có detailSheets → thêm mục "Xuất chi tiết (kèm hóa đơn)": như tổng quan + các sheet hóa đơn.
 * Bảng chi tiết trên màn hình chỉ tải các dòng mới nhất → khi xuất tải lại đủ dòng.
 */
export function DlclExportButton<T extends ExportableReport>({
  page,
  title,
  filters,
  options,
  data,
  disabled,
  sheets,
  detailSheets,
}: {
  page: DlclPage;
  title: string;
  filters: DlclFilters;
  options?: DlclOptions;
  data: T | undefined;
  /** Đang tải theo bộ lọc mới: số trên màn hình còn là của bộ lọc cũ. */
  disabled?: boolean;
  /** detailed = bản "Xuất chi tiết" (sheet Chi tiết kèm dòng trả hàng). */
  sheets: (data: T, detailed: boolean) => DlclSheet[];
  /** Sheet thêm của bản chi tiết (đặt trước các sheet tổng quan). */
  detailSheets?: (data: T) => DlclSheet[];
}) {
  const { data: kdOptions } = useKdOptions();
  const customers = useKdSelectedCustomers(filters.customerIds);
  const run = async (withDetail: boolean) => {
    if (!data) return;
    try {
      // Bảng chi tiết trên màn hình chỉ có dòng mới nhất; bản chi tiết cần cả phiếu trả hàng
      // (chỉ trả về khi full) → tải lại đủ.
      const d =
        data.detail?.truncated || (withDetail && detailSheets)
          ? await analyticsDlclApi.get<T>(page, { ...filters, full: true })
          : data;
      await writeDlclExcel(
        `${page}-${filters.year}${withDetail ? "-chi-tiet" : ""}`,
        [
          ...(withDetail && detailSheets ? detailSheets(d) : []),
          ...sheets(d, withDetail && !!detailSheets),
          infoSheet({
            title,
            period: d.period,
            updatedAt: d.updatedAt,
            program: d.program,
            filters,
            options,
            columnNames: d.columns?.map((c) => c.name),
            scope: salesScopeInfo(filters, kdOptions, customers),
          }),
        ],
      );
      if (d.detail?.truncated)
        toast.warning(
          `Dữ liệu chi tiết chỉ có ${formatNumber(d.detail.rows.length)} / ${formatNumber(d.detail.count)} dòng mới nhất — thu hẹp bộ lọc để xuất hết.`,
        );
      else toast.success("Xuất file thành công");
    } catch (e) {
      toast.error((e as Error).message || "Không xuất được file");
    }
  };
  return (
    <ExportMenu
      variant="outline"
      onExportOverview={() => run(false)}
      onExportDetail={detailSheets ? () => run(true) : undefined}
      detailLabel="Xuất chi tiết (kèm hóa đơn)"
      disabled={disabled || !data?.period}
    />
  );
}
