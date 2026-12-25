"use client";

import { useMemo, useState } from "react";
import { ChevronsDownUp, ChevronsUpDown, Loader2 } from "lucide-react";
import { ColumnToggle } from "@/components/shared/ColumnToggle";
import { ExportMenu } from "@/components/reports/ExportMenu";
import type { TonKhoFilters } from "@/lib/api/analytics-ton-kho";
import {
  useExportTonKho,
  useTonKhoFilterOptions,
  useTonKhoTheoNgay,
} from "@/lib/hooks/useAnalyticsTonKho";
import { usePageSize } from "@/lib/hooks/usePageSize";
import {
  ErrorBox,
  LoadingBlock,
  UpdatedAt,
} from "../mua-hang/MuaHangCommon";
import { fmtDate } from "../mua-hang/muaHangFormat";
import { Panel } from "../shared/AnalyticsCharts";
import { MisaOnlyPanel } from "./MisaOnlyPanel";
import { TonKhoFilterBar } from "./TonKhoFilterBar";
import { TonKhoGuide } from "./TonKhoGuide";
import { TonKhoTable } from "./TonKhoTable";
import { HIDDEN_BY_DEFAULT, stockColumns } from "./tonKhoColumns";
import { buildStockGroups, totalLine } from "./tonKhoGroups";

const flip = (list: string[], key: string) =>
  list.includes(key) ? list.filter((k) => k !== key) : [...list, key];

export function TonKhoTheoNgayView() {
  const [filters, setFilters] = useState<TonKhoFilters>({});
  const [hidden, setHidden] = useState<string[]>(HIDDEN_BY_DEFAULT);
  const [limit, setLimit] = usePageSize("tonKhoTheoNgayPageSize");
  const { data: options } = useTonKhoFilterOptions();
  const { data, isLoading, isFetching, error } = useTonKhoTheoNgay(filters);
  const exportFile = useExportTonKho();

  const groups = useMemo(
    () => buildStockGroups(data?.rows ?? []),
    [data?.rows],
  );
  const columns = useMemo(
    () =>
      data
        ? stockColumns(
            data.branches,
            data.misa.status === "ok" ? data.misa.branches : [],
          )
        : [],
    [data],
  );
  const visible = useMemo(
    () => columns.filter((c) => !hidden.includes(c.key)),
    [columns, hidden],
  );
  const totals = data?.rows.length
    ? totalLine(
        data.totals,
        data.misa.status === "ok" ? data.misa.totals : null,
        groups,
      )
    : null;

  // Nhóm mở sẵn hoặc thu gọn sẵn, `flipped` là các nhóm đã bấm ngược lại.
  const [folded, setFolded] = useState(false);
  const [flipped, setFlipped] = useState<string[]>([]);
  const hasGroups = groups.some((g) => g.children.length);

  return (
    <>
      <TonKhoFilterBar
        filters={filters}
        onChange={setFilters}
        options={options}
        minDate={data?.minDate}
        right={
          <>
            {isFetching && (
              <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
            )}
            <ExportMenu
              variant="outline"
              disabled={!data?.rows.length || isFetching}
              onExportOverview={async () => {
                if (!data) return;
                // Lỗi đã báo bằng toast trong hook.
                await exportFile
                  .mutateAsync({
                    filters,
                    fileName: `ton-kho-den-het-ngay-${fmtDate(data.date).replaceAll("/", "-")}.xlsx`,
                  })
                  .catch(() => undefined);
              }}
            />
          </>
        }
      />
      {error ? (
        <ErrorBox error={error} />
      ) : isLoading || !data ? (
        <LoadingBlock />
      ) : (
        <Panel
          title={`Tồn kho đến hết ngày ${fmtDate(data.date)}`}
          subtitle={`Tính theo thẻ kho, gồm cả hàng hư, cận date, khuyến mãi; không gồm hàng đang chuyển giữa chi nhánh. Giá bán là giá hiện tại. Xem được từ ngày ${fmtDate(data.minDate)}.`}
          right={
            <div className="flex items-center gap-2">
              {hasGroups && (
                <button
                  type="button"
                  className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap"
                  onClick={() => {
                    setFolded((f) => !f);
                    setFlipped([]);
                  }}>
                  {folded ? (
                    <ChevronsUpDown className="w-4 h-4" />
                  ) : (
                    <ChevronsDownUp className="w-4 h-4" />
                  )}
                  {folded ? "Mở các nhóm" : "Thu gọn nhóm"}
                </button>
              )}
              <ColumnToggle
                columns={columns.map((c) => ({
                  key: c.key,
                  label: c.title,
                  visible: !hidden.includes(c.key),
                }))}
                onToggle={(key) => setHidden((h) => flip(h, key))}
              />
            </div>
          }>
          <TonKhoGuide misa={data.misa} branches={data.branches} />
          <TonKhoTable
            columns={visible}
            groups={groups}
            totals={totals}
            isOpen={(key) => flipped.includes(key) === folded}
            onToggle={(key) => setFlipped((f) => flip(f, key))}
            pageSize={limit}
            onPageSizeChange={setLimit}
          />
          <UpdatedAt at={data.updatedAt} />
        </Panel>
      )}
      {data && !error && <MisaOnlyPanel misa={data.misa} />}
    </>
  );
}
