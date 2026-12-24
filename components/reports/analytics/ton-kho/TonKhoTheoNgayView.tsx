"use client";

import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { ColumnToggle } from "@/components/shared/ColumnToggle";
import { ExportMenu } from "@/components/reports/ExportMenu";
import type {
  MisaCell,
  TonKhoFilters,
  TonKhoMisa,
  TonKhoRow,
} from "@/lib/api/analytics-ton-kho";
import {
  useExportTonKho,
  useTonKhoFilterOptions,
  useTonKhoTheoNgay,
} from "@/lib/hooks/useAnalyticsTonKho";
import { usePageSize } from "@/lib/hooks/usePageSize";
import { formatDate, formatNumber } from "@/lib/utils";
import { MISA_UNIT_CONVERSIONS } from "@/lib/utils/vat";
import { PagedTable, type KeToanColumn } from "../ke-toan/KeToanShared";
import {
  ErrorBox,
  LoadingBlock,
  NoteBox,
  UpdatedAt,
} from "../mua-hang/MuaHangCommon";
import { fmtDate } from "../mua-hang/muaHangFormat";
import { Panel } from "../shared/AnalyticsCharts";
import { MisaOnlyPanel } from "./MisaOnlyPanel";
import { TonKhoFilterBar } from "./TonKhoFilterBar";
import { misaQty, qty } from "./tonKhoFormat";

type Column = KeToanColumn<TonKhoRow> & { label: string };

const price = (v: unknown) => (typeof v === "number" ? formatNumber(v) : "");
const negative = (v: unknown) =>
  typeof v === "number" && v < 0 ? "#C0392B" : undefined;
/** Lệch (thừa hay thiếu) đều tô đỏ, khớp thì mờ đi. */
const mismatch = (v: unknown) =>
  typeof v !== "number" ? undefined : v ? "#C0392B" : "var(--dt-text-muted)";

const text = (
  key: string,
  label: string,
  value: (r: TonKhoRow) => string | null,
): Column => ({ key, label, value, sortable: true });

const PRODUCT_COLUMNS: Column[] = [
  text("code", "Mã POS", (r) => r.code),
  // Hai cột chữ dài để hẹp cho đỡ phải cuộn ngang, chữ tự xuống dòng (đuôi tên - AA / - BB cần thấy đủ).
  {
    ...text("misaCode", "Mã Misa", (r) => r.misaCode),
    format: (v) =>
      v ? (
        <span className="block min-w-[90px] [overflow-wrap:anywhere]">
          {String(v)}
        </span>
      ) : (
        ""
      ),
  },
  {
    ...text("name", "Tên hàng", (r) => r.name),
    format: (v) => <span className="block min-w-[180px]">{String(v)}</span>,
  },
  text("unit", "ĐVT", (r) => r.unit),
  text("productType", "Loại hàng", (r) => r.productType),
  text("origin", "Nguồn gốc", (r) => r.origin),
  text("category", "Danh mục", (r) => r.category),
  text("brand", "Thương hiệu", (r) => r.brand),
  text("status", "Trạng thái", (r) =>
    // Dòng tổng không có mã hàng.
    !r.code ? null : r.isActive ? "Đang kinh doanh" : "Ngừng kinh doanh",
  ),
];

const priceColumn = (
  key: keyof TonKhoRow["prices"],
  label: string,
): Column => ({
  key,
  label,
  align: "right",
  value: (r) => r.prices[key],
  format: price,
  sortable: true,
});
const PRICE_COLUMNS: Column[] = [
  priceColumn("wholesaleHcm", "Bảng giá buôn HCM"),
  priceColumn("wholesaleHn", "Bảng giá buôn HN"),
  priceColumn("retailHcm", "Bảng giá lẻ HCM"),
  priceColumn("base", "Bảng giá chung"),
];

const misaColumn = (
  branch: { id: number; name: string },
  key: keyof MisaCell,
  label: string,
  extra: Partial<Column>,
): Column => ({
  key: `misa-${key}-${branch.id}`,
  label: `${label} ${branch.name}`,
  align: "right",
  value: (r) => r.misa?.cells[branch.id]?.[key],
  format: misaQty,
  sortable: true,
  ...extra,
});

/**
 * Chênh lệch của mã dùng chung Mã Misa là của cả nhóm, nên ghi thêm tồn POS cả nhóm ngay dưới
 * để không bị hiểu là số của riêng dòng đó.
 */
const diffColumn = (branch: { id: number; name: string }): Column =>
  misaColumn(branch, "diff", "Chênh lệch", {
    color: mismatch,
    format: (v, { misa }) => {
      const cell = misa?.cells[branch.id];
      if (!cell || !misa.sharedWith.length) return misaQty(v);
      return (
        <>
          {misaQty(v)}
          <span
            className="block text-[11px] whitespace-nowrap"
            style={{ color: "var(--dt-text-muted)" }}>
            cả nhóm {misa.sharedWith.length + 1} mã:{" "}
            {misaQty(cell.qty + cell.diff)}
          </span>
        </>
      );
    },
  });

/** Tổng các cột Tồn Misa đang hiện; để trống khi không có gì để so. */
const MISA_TOTAL_COLUMN: Column = {
  key: "misaTotal",
  label: "Tổng tồn Misa",
  align: "right",
  value: ({ misa }) => {
    const cells = Object.values(misa?.cells ?? {});
    return cells.length ? cells.reduce((sum, c) => sum + c.qty, 0) : undefined;
  },
  format: misaQty,
  sortable: true,
};

/** Vì sao số so với Misa của dòng này cần đọc khác đi. */
const MISA_NOTE_COLUMN: Column = {
  ...text("misaNote", "Ghi chú Misa", ({ code, misa }) => {
    // Sản phẩm đổi đơn vị (BSA1): backend đã nhân sẵn tồn POS, giá bán thì không đổi.
    const conversion = MISA_UNIT_CONVERSIONS[code];
    return [
      conversion
        ? `Tồn POS đã nhân ${conversion.factor} để tính theo ${conversion.unitName}, giá bán giữ nguyên`
        : misa?.unit && `Tính theo ${misa.unit}`,
      misa?.sharedWith.length &&
        `Chung Mã Misa với ${misa.sharedWith.join(", ")}`,
    ]
      .filter(Boolean)
      .join(" · ");
  }),
  // Chỉ nới rộng khi có chữ, để bảng không rộng thêm vì cột trống.
  format: (v) =>
    v ? <span className="block min-w-[240px]">{String(v)}</span> : "",
};

function MisaStatus({ misa }: { misa: TonKhoMisa }) {
  if (misa.status !== "ok")
    return (
      <div className="mb-3">
        <NoteBox>
          {misa.status === "error"
            ? "Chưa lấy được tồn trên Misa, bảng chỉ có tồn POS. Hãy tải lại sau ít phút."
            : "Chưa có số tồn trên Misa của ngày này, bảng chỉ có tồn POS."}
        </NoteBox>
      </div>
    );
  return (
    <div
      className="mb-3 text-[12.5px]"
      style={{ color: "var(--dt-text-secondary)" }}>
      <b>
        {misa.takenAt
          ? `Tồn Misa lấy lúc ${formatDate(misa.takenAt)}.`
          : "Tồn Misa là số đã lưu cuối ngày này, không đổi theo nếu Misa sửa chứng từ lùi ngày."}
      </b>{" "}
      Chênh lệch = tồn POS − tồn Misa; các mã POS dùng chung Mã Misa thì cộng
      tồn cả nhóm rồi mới so. Hóa đơn được ghi vào Misa theo ngày đẩy, nên hàng
      đã bán mà chưa đẩy cũng tạo chênh lệch (cột “Bán, chưa đẩy Misa”, tính hóa
      đơn trong 14 ngày gần nhất).
    </div>
  );
}

/** Cột ẩn sẵn cho bảng đỡ rộng; file Excel luôn có đủ cột. */
const HIDDEN_BY_DEFAULT = [
  "productType",
  "origin",
  "category",
  "brand",
  "status",
];

export function TonKhoTheoNgayView() {
  const [filters, setFilters] = useState<TonKhoFilters>({});
  const [hidden, setHidden] = useState<string[]>(HIDDEN_BY_DEFAULT);
  const [limit, setLimit] = usePageSize("tonKhoTheoNgayPageSize");
  const { data: options } = useTonKhoFilterOptions();
  const { data, isLoading, isFetching, error } = useTonKhoTheoNgay(filters);
  const exportFile = useExportTonKho();

  const branches = data?.branches;
  const misa = data?.misa;
  const columns = useMemo<Column[]>(() => {
    const stockColumn = (
      key: string,
      label: string,
      value: (r: TonKhoRow) => number | undefined,
    ): Column => ({
      key,
      label,
      align: "right",
      value,
      format: qty,
      color: negative,
      sortable: true,
    });
    const compared = misa?.status === "ok" ? misa.branches : [];
    return [
      ...PRODUCT_COLUMNS,
      // Số Misa đứng ngay sau tồn POS của cùng kho để đối chiếu theo hàng ngang.
      ...(branches ?? []).flatMap((b) => [
        stockColumn(`branch-${b.id}`, b.name, (r) => r.stock[b.id]),
        ...(compared.some((m) => m.id === b.id)
          ? [
              misaColumn(b, "qty", "Tồn Misa", {}),
              diffColumn(b),
              misaColumn(b, "unpushed", "Bán, chưa đẩy Misa", { format: qty }),
            ]
          : []),
      ]),
      stockColumn("total", "Tổng tồn", (r) => r.total),
      ...(compared.length ? [MISA_TOTAL_COLUMN, MISA_NOTE_COLUMN] : []),
      ...PRICE_COLUMNS,
    ];
  }, [branches, misa]);
  const visible = useMemo(
    () => columns.filter((c) => !hidden.includes(c.key)),
    [columns, hidden],
  );

  const totals: TonKhoRow | null = data?.rows.length
    ? {
        code: "",
        misaCode: null,
        name: "",
        unit: null,
        brand: null,
        productType: null,
        origin: null,
        category: null,
        isActive: true,
        stock: data.totals.stock,
        total: data.totals.total,
        prices: {
          wholesaleHcm: null,
          wholesaleHn: null,
          retailHcm: null,
          base: null,
        },
        misa: { unit: null, sharedWith: [], cells: data.misa.totals },
      }
    : null;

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
            <ColumnToggle
              columns={columns.map((c) => ({
                key: c.key,
                label: c.label,
                visible: !hidden.includes(c.key),
              }))}
              onToggle={(key) =>
                setHidden((h) =>
                  h.includes(key) ? h.filter((k) => k !== key) : [...h, key],
                )
              }
            />
          }>
          <MisaStatus misa={data.misa} />
          <PagedTable
            columns={visible}
            rows={data.rows}
            totals={totals}
            rowKey={(r) => r.code}
            pageSize={limit}
            onPageSizeChange={setLimit}
            unit="sản phẩm"
            empty="Không có sản phẩm nào khớp bộ lọc"
          />
          <UpdatedAt at={data.updatedAt} />
        </Panel>
      )}
      {data && !error && <MisaOnlyPanel misa={data.misa} />}
    </>
  );
}
