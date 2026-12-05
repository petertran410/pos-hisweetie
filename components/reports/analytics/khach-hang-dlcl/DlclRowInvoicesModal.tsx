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

/** Hóa đơn hoặc phiếu trả, kèm số đã tách theo cột (dòng Tổng cộng thẳng các cột này). */
type Doc = RowInvoice & {
  kind: "inv" | "ret";
  invQty: number | null;
  retQty: number | null;
  invAmount: number | null;
  retAmount: number | null;
  net: number | null;
};

const toDoc = (r: RowInvoice, kind: Doc["kind"]): Doc =>
  kind === "inv"
    ? {
        ...r,
        kind,
        invQty: r.quantity,
        retQty: null,
        invAmount: r.amount,
        retAmount: null,
        net: r.amount,
      }
    : {
        ...r,
        kind,
        invQty: null,
        retQty: r.quantity,
        invAmount: null,
        retAmount: r.amount,
        net: r.amount === null ? null : -r.amount,
      };

/**
 * Hóa đơn và phiếu trả hàng của 1 hàng bảng theo khách (người đại diện, hoặc khách cha / khách
 * chưa có người đại diện): cùng bộ lọc và kỳ của trang; tiền hàng chỉ tính dòng hàng khớp bộ
 * lọc nên dòng Tổng bằng cột Tổng của hàng đó (tiền hàng, số lượng trả hàng, sau trả hàng).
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
  const invoices = data?.invoices ?? [];
  const returns = data?.returns ?? [];
  const rows: Doc[] = [
    ...invoices.map((r) => toDoc(r, "inv")),
    ...returns.map((r) => toDoc(r, "ret")),
  ].sort(
    (a, b) => b.date.localeCompare(a.date) || b.code.localeCompare(a.code)
  );
  const customers = new Set(rows.map((r) => r.customerCode)).size;
  const hasRep = rows.some((r) => r.representative);
  const hasReturns = returns.length > 0;
  const num = (key: keyof Doc, label: string): AnalyticsColumn<Doc> => ({
    key,
    label,
    align: "right",
    format: (v) => numText(v as number | null),
  });

  const columns: AnalyticsColumn<Doc>[] = [
    {
      key: "date",
      label: "Ngày",
      format: (v) => (v ? fmtDate(String(v)) : ""),
    },
    {
      key: "kind",
      label: "Loại",
      format: (v, r) =>
        !r.code ? (
          ""
        ) : r.kind === "ret" ? (
          <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">
            Trả hàng
          </span>
        ) : (
          "Hóa đơn"
        ),
    },
    {
      key: "code",
      label: "Mã chứng từ",
      format: (v, r) =>
        r.code ? (
          <CodeLink
            entity={r.kind === "ret" ? "return-order" : "invoice"}
            code={r.code}
          />
        ) : (
          ""
        ),
    },
    { key: "customerCode", label: "Mã khách" },
    { key: "customerName", label: "Tên khách" },
    ...(hasRep
      ? [
          {
            key: "representative",
            label: "Người đại diện",
          } as AnalyticsColumn<Doc>,
        ]
      : []),
    num("invQty", "Số lượng hàng"),
    ...(hasReturns ? [num("retQty", "Số lượng trả hàng")] : []),
    num("invAmount", "Tổng tiền hàng"),
    ...(hasReturns
      ? [
          num("retAmount", "Tiền hàng trả"),
          num("net", "Tổng tiền hàng sau trả hàng"),
        ]
      : []),
  ];
  const sum = (k: "invQty" | "retQty" | "invAmount" | "retAmount" | "net") =>
    rows.reduce((s, r) => s + (r[k] ?? 0), 0);
  const totals: Doc | null =
    rows.length && !data?.truncated
      ? {
          kind: "inv",
          date: "",
          code: "",
          customerCode: null,
          customerName: null,
          representative: null,
          quantity: 0,
          amount: null,
          invQty: sum("invQty"),
          retQty: sum("retQty"),
          invAmount: sum("invAmount"),
          retAmount: sum("retAmount"),
          net: sum("net"),
        }
      : null;

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className="bg-white rounded-lg w-full max-w-fit max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Receipt className="w-5 h-5 text-brand" />
              <span className="truncate">
                Hóa đơn & trả hàng · {label ?? BLANK_LABEL}
              </span>
            </h2>
            <div className="text-[12.5px] text-gray-500 mt-0.5">
              {data?.period ? `Kỳ ${periodText(data.period)}` : ""}
              {rows.length > 0 &&
                ` · ${formatNumber(data?.count ?? invoices.length)} hóa đơn · ${formatNumber(returns.length)} phiếu trả · ${formatNumber(customers)} khách`}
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
              rowKey={(r, i) => `${r.kind}-${r.code}-${r.customerCode}-${i}`}
              maxHeight={560}
              empty="Không có hóa đơn hay phiếu trả nào khớp bộ lọc hàng của trang trong kỳ này"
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
    document.body
  );
}
