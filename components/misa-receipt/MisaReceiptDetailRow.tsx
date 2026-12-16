"use client";

import { Loader2 } from "lucide-react";
import { useReceiptPreview } from "@/lib/hooks/useMisaReceipt";
import { formatCurrency } from "@/lib/utils";
import { formatReceiptDate } from "./MisaReceiptBadges";

/** Ngày Misa ("2026-12-14T09:49:02" hoặc có khoảng trắng) → dd/mm/yyyy HH:mm:ss, không new Date. */
const formatPostedDate = (v?: string) =>
  v ? formatReceiptDate(v.replace("T", " ").slice(0, 19), true) : "-";

const heading =
  "text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2";

/**
 * Dòng mở rộng dưới 1 chứng từ (giống chi tiết hóa đơn VAT): chứng từ Thu
 * tiền gửi sẽ tạo trên Misa, khách POS → khách MISA, vấn đề và thao tác.
 */
export function MisaReceiptDetailRow({
  rowKey,
  colSpan,
  customers,
  issues,
  actions,
}: {
  rowKey: string;
  colSpan: number;
  customers: React.ReactNode;
  issues: React.ReactNode;
  actions: React.ReactNode;
}) {
  const { data, isLoading, error } = useReceiptPreview(rowKey);
  const row = data?.row;
  const voucher = data?.voucher;
  const details = voucher?.detail ?? [];
  const missingObject =
    !!voucher &&
    (!voucher.account_object_id || details.some((d) => !d.account_object_id));

  return (
    <tr>
      <td
        colSpan={colSpan}
        className="px-4 pb-4 bg-brand-soft border-x-2 border-b-2 border-brand">
        <div className="bg-white border border-[var(--dt-border)] rounded-xl p-4 text-sm">
          {isLoading ? (
            <div className="py-8 flex justify-center text-gray-400">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : error ? (
            <div className="text-red-600">
              {error instanceof Error ? error.message : "Không tải được"}
            </div>
          ) : row && voucher ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="min-w-0">
                <div className={heading}>Chứng từ Thu tiền gửi sẽ tạo</div>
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
                    {voucher.bank_account_number ||
                      row.bank.accountNumber ||
                      "-"}
                    {row.bank.bankName ? ` · ${row.bank.bankName}` : ""}
                  </dd>
                  <dt className="text-gray-500">Lý do thu</dt>
                  <dd>{voucher.journal_memo || "-"}</dd>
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
              </div>

              <div className="min-w-0">
                <div className={heading}>Khách hàng</div>
                {customers}
                {row.cashFlows.length > 0 && (
                  <div className="mt-3 text-xs text-gray-500 space-y-0.5">
                    {row.customers.map((c) => (
                      <div key={c.id}>
                        Phiếu thu {c.cashFlowCodes.join(", ")} ·{" "}
                        {formatCurrency(c.amount)}
                      </div>
                    ))}
                  </div>
                )}
                {missingObject && (
                  <div className="mt-3 rounded-lg px-3 py-2 bg-amber-100 text-amber-800 text-xs">
                    Có khách chưa ghép MISA: để trống mã, tên đối tượng; Lý do
                    thu ghi mã và tên khách POS. Nếu TK 131 trên AMIS bắt buộc
                    theo đối tượng, MISA sẽ trả lỗi qua callback.
                  </div>
                )}
              </div>

              <div className="min-w-0 flex flex-col gap-3">
                {row.content && (
                  <div>
                    <div className={heading}>Nội dung chuyển khoản</div>
                    <div className="font-mono text-xs text-gray-700 bg-gray-50 rounded-md px-2 py-1.5 break-words">
                      {row.content}
                    </div>
                  </div>
                )}
                <div>
                  <div className={heading}>Vấn đề</div>
                  {issues}
                </div>
                <details className="rounded-lg border border-gray-200">
                  <summary className="px-3 py-2 cursor-pointer text-xs text-gray-600 select-none">
                    Dữ liệu gửi Misa (JSON)
                  </summary>
                  <pre className="px-3 pb-3 text-[11px] leading-snug overflow-auto max-h-72 whitespace-pre-wrap break-all">
                    {JSON.stringify(voucher, null, 2)}
                  </pre>
                </details>
                <div className="flex flex-wrap justify-end gap-2 mt-auto">
                  {actions}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </td>
    </tr>
  );
}
