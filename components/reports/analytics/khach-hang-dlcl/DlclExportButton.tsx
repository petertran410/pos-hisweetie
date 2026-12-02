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
import { formatNumber } from "@/lib/utils";
import { ExportButton } from "../ke-toan/KeToanShared";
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
}: {
  page: DlclPage;
  title: string;
  filters: DlclFilters;
  options?: DlclOptions;
  data: T | undefined;
  /** Đang tải theo bộ lọc mới: số trên màn hình còn là của bộ lọc cũ. */
  disabled?: boolean;
  sheets: (data: T) => DlclSheet[];
}) {
  const onExport = async () => {
    if (!data) return;
    const d = data.detail?.truncated
      ? await analyticsDlclApi.get<T>(page, { ...filters, full: true })
      : data;
    await writeDlclExcel(`${page}-${filters.year}`, [
      ...sheets(d),
      infoSheet({
        title,
        period: d.period,
        updatedAt: d.updatedAt,
        program: d.program,
        filters,
        options,
        columnNames: d.columns?.map((c) => c.name),
      }),
    ]);
    if (d.detail?.truncated)
      toast.warning(
        `Sheet Chi tiết chỉ có ${formatNumber(d.detail.rows.length)} / ${formatNumber(d.detail.count)} dòng mới nhất — thu hẹp bộ lọc để xuất hết.`,
      );
    else toast.success("Xuất file thành công");
  };
  return (
    <ExportButton onExport={onExport} disabled={disabled || !data?.period} />
  );
}
