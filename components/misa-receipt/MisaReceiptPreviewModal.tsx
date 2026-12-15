"use client";

import { Loader2, UploadCloud, X } from "lucide-react";
import { useReceiptPreview } from "@/lib/hooks/useMisaReceipt";
import { formatCurrency } from "@/lib/utils";
import type { ReceiptRow } from "@/lib/api/misa-receipt";
import { formatReceiptDate, ReceiptSourceChip } from "./MisaReceiptBadges";

/** Ngày Misa ("2026-12-14T09:49:02" hoặc có khoảng trắng) → dd/mm/yyyy HH:mm:ss, không new Date. */
const formatPostedDate = (v?: string) =>
  v ? formatReceiptDate(v.replace("T", " ").slice(0, 19), true) : "-";

export function MisaReceiptPreviewModal({
  rowKey,
  onClose,
  canPush,
  onPush,
}: {
  rowKey: string;
  onClose: () => void;
  canPush: boolean;
  /** Đẩy dòng đang xem (trang xử lý xác nhận + đẩy lại). */
  onPush: (row: ReceiptRow) => void;
}) {
  const { data, isLoading, error } = useReceiptPreview(rowKey);
  const row = data?.row;
  const voucher = data?.voucher;
  const details = voucher?.detail ?? [];
  const missingObject =
    !!voucher &&
    (!voucher.account_object_id || details.some((d) => !d.account_object_id));
  const pushable =
    !!row &&
    row.blockReasons.length === 0 &&
    !row.invalid &&
    (row.sync.status === "NOT_PUSHED" || row.sync.status === "FAILED");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b">
          <h3 className="text-base font-semibold text-gray-900 min-w-0 truncate">
            Xem trước
            {row
              ? ` · ${row.sourceType === "SEPAY" ? "SePay" : "Nhập tay"} ${row.bank.bankName ?? ""} ${row.refno}`
              : ""}
          </h3>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800">
              Thu tiền gửi
            </span>
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-gray-100 text-gray-500"
              aria-label="Đóng">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-5 py-4 space-y-3 text-sm">
          {isLoading ? (
            <div className="py-10 flex justify-center text-gray-400">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : error ? (
            <div className="text-red-600">
              {error instanceof Error ? error.message : "Không tải được"}
            </div>
          ) : row && voucher ? (
            <>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <ReceiptSourceChip source={row.sourceType} />
                <span>
                  voucher_type {String(voucher.voucher_type ?? "-")} · reftype{" "}
                  {String(voucher.reftype ?? "-")} · lý do{" "}
                  {String(voucher.reason_type_id ?? "-")}
                </span>
              </div>

              <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                <dt className="text-gray-500">Số chứng từ</dt>
                <dd className="font-semibold break-all">
                  {voucher.org_refno || row.refno}
                </dd>
                <dt className="text-gray-500">Ngày</dt>
                <dd>{formatPostedDate(voucher.posted_date)}</dd>
                <dt className="text-gray-500">Đối tượng</dt>
                <dd>
                  {voucher.account_object_code
                    ? `${voucher.account_object_code} · ${voucher.account_object_name ?? ""}`
                    : "(để trống)"}
                </dd>
                <dt className="text-gray-500">Nộp vào TK</dt>
                <dd>
                  {voucher.bank_account_number || row.bank.accountNumber || "-"}
                  {row.bank.bankName ? ` · ${row.bank.bankName}` : ""}
                </dd>
                <dt className="text-gray-500">Lý do thu</dt>
                <dd>{voucher.journal_memo || "-"}</dd>
                {row.cashFlows.length > 0 && (
                  <>
                    <dt className="text-gray-500">Phiếu thu POS</dt>
                    <dd>
                      {row.customers.map((c) => (
                        <div key={c.id}>
                          {c.cashFlowCodes.join(", ")} · {c.name} ·{" "}
                          {formatCurrency(c.amount)}
                        </div>
                      ))}
                    </dd>
                  </>
                )}
                <dt className="text-gray-500">Hạch toán</dt>
                <dd className="space-y-1.5">
                  {details.length === 0
                    ? "-"
                    : details.map((d, i) => (
                        <div key={i}>
                          <div>Diễn giải: {d.description || "-"}</div>
                          <div>
                            Nợ <b>{d.debit_account || "[TK Nợ]"}</b> / Có{" "}
                            <b>{d.credit_account || "-"}</b> ·{" "}
                            {formatCurrency(d.amount ?? 0)}
                            {d.account_object_code
                              ? ` · ${d.account_object_code}`
                              : ""}
                          </div>
                        </div>
                      ))}
                </dd>
                <dt className="text-gray-500">Tổng tiền</dt>
                <dd className="font-semibold">
                  {formatCurrency(voucher.total_amount ?? row.amount)}
                </dd>
              </dl>

              {row.blockReasons.length > 0 && (
                <div className="rounded-lg px-3 py-2 bg-red-50 text-red-700 text-xs">
                  Bị chặn: {row.blockReasons.join("; ")}
                </div>
              )}
              {missingObject && (
                <div className="rounded-lg px-3 py-2 bg-amber-100 text-amber-800 text-xs">
                  Có khách chưa ghép MISA: để trống mã, tên đối tượng; Lý do
                  thu ghi mã và tên khách POS. Nếu TK 131 trên AMIS bắt buộc
                  theo đối tượng, MISA sẽ trả lỗi qua callback.
                </div>
              )}

              <details className="rounded-lg border border-gray-200">
                <summary className="px-3 py-2 cursor-pointer text-xs text-gray-600 select-none">
                  Dữ liệu gửi Misa (JSON)
                </summary>
                <pre className="px-3 pb-3 text-[11px] leading-snug overflow-auto max-h-72 whitespace-pre-wrap break-all">
                  {JSON.stringify(voucher, null, 2)}
                </pre>
              </details>
            </>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-1.5 border rounded-lg text-sm text-gray-600 hover:bg-gray-50">
            Đóng
          </button>
          {canPush && row && pushable && (
            <button
              onClick={() => onPush(row)}
              className="px-4 py-1.5 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark flex items-center gap-1.5">
              <UploadCloud className="w-4 h-4" />
              Đẩy Misa
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
