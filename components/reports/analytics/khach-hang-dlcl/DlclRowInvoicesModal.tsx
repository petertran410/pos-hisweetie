"use client";

import { createPortal } from "react-dom";
import { Loader2, Receipt, X } from "lucide-react";
import type {
  DlclFilters,
  DlclPage,
  RowInvoice,
} from "@/lib/api/analytics-khach-hang-dlcl";
import { useDlclRowInvoices } from "@/lib/hooks/useAnalyticsKhachHangDlcl";
import { CodeLink } from "@/components/shared/CodeLink";
import { formatNumber } from "@/lib/utils";
import { AnalyticsTable, type AnalyticsColumn } from "../shared/AnalyticsTable";
import { BLANK_LABEL } from "../analyticsFormat";
import { numText, periodText } from "./dlclFormat";

const fmtDate = (iso: string) => iso.split("-").reverse().join("/");

/**
 * Hóa đơn của 1 hàng bảng theo khách (người đại diện, hoặc khách cha / khách chưa có người đại
 * diện): cùng bộ lọc và kỳ của trang; tiền hàng chỉ tính dòng hàng khớp bộ lọc nên cộng lại
 * bằng cột Tổng của hàng đó.
 */
export function DlclRowInvoicesModal({
  page,
  filters,
  label,
  onClose,
}: {
  page: DlclPage;
  filters: DlclFilters;
  label: string | null;
  onClose: () => void;
}) {
  const { data, isLoading, error } = useDlclRowInvoices(page, filters, label);
  const rows = data?.invoices ?? [];
  const customers = new Set(rows.map((r) => r.customerCode)).size;
  const hasRep = rows.some((r) => r.representative);

  const columns: AnalyticsColumn<RowInvoice>[] = [
    {
      key: "date",
      label: "Ngày",
      format: (v) => (v ? fmtDate(String(v)) : ""),
    },
    {
      key: "code",
      label: "Mã hóa đơn",
      format: (v, r) =>
        r.code ? <CodeLink entity="invoice" code={r.code} /> : "",
    },
    { key: "customerCode", label: "Mã khách" },
    { key: "customerName", label: "Tên khách" },
    ...(hasRep
      ? [
          {
            key: "representative",
            label: "Người đại diện",
          } as AnalyticsColumn<RowInvoice>,
        ]
      : []),
    {
      key: "quantity",
      label: "Số lượng hàng",
      align: "right",
      format: (v) => numText(v as number | null),
    },
    {
      key: "amount",
      label: "Tổng tiền hàng",
      align: "right",
      format: (v) => numText(v as number | null),
    },
  ];
  const totals: RowInvoice | null =
    rows.length && !data?.truncated
      ? {
          date: "",
          code: "",
          customerCode: null,
          customerName: null,
          representative: null,
          quantity: rows.reduce((s, r) => s + r.quantity, 0),
          amount: rows.reduce((s, r) => s + (r.amount ?? 0), 0),
        }
      : null;

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className="bg-white rounded-lg w-full max-w-5xl max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Receipt className="w-5 h-5 text-brand" />
              <span className="truncate">Hóa đơn · {label ?? BLANK_LABEL}</span>
            </h2>
            <div className="text-[12.5px] text-gray-500 mt-0.5">
              {data?.period ? `Kỳ ${periodText(data.period)}` : ""}
              {rows.length > 0 &&
                ` · ${formatNumber(data?.count ?? rows.length)} hóa đơn · ${formatNumber(customers)} khách`}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-5 space-y-3">
          {data?.truncated && (
            <p className="text-[12.5px] text-amber-700">
              Hiển thị {formatNumber(rows.length)} /{" "}
              {formatNumber(data.count ?? 0)} hóa đơn mới nhất — thu hẹp kỳ để
              xem hết.
            </p>
          )}
          {error ? (
            <p className="py-10 text-center text-sm text-red-600">
              Không tải được hóa đơn: {(error as Error).message}
            </p>
          ) : isLoading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm text-gray-500">
              <Loader2 className="w-5 h-5 animate-spin text-brand" /> Đang
              tải...
            </div>
          ) : (
            <AnalyticsTable
              columns={columns}
              rows={rows}
              totals={totals}
              rowKey={(r, i) => `${r.code}-${r.customerCode}-${i}`}
              maxHeight={560}
              empty="Không có hóa đơn nào khớp bộ lọc hàng của trang trong kỳ này"
            />
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-600">
            Đóng
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
