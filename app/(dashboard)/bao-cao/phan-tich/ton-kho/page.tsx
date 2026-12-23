"use client";

import { AnalyticsReportShell } from "@/components/reports/analytics/AnalyticsReportShell";
import { TonKhoTheoNgayView } from "@/components/reports/analytics/ton-kho/TonKhoTheoNgayView";

// Phân tích › Tồn Kho Theo Ngày: tồn từng chi nhánh đến hết ngày được chọn, xuất Excel theo bộ lọc.
export default function Page() {
  return (
    <AnalyticsReportShell report="ton-kho">
      <TonKhoTheoNgayView />
    </AnalyticsReportShell>
  );
}
