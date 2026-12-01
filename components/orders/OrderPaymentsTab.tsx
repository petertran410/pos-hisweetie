"use client";

import { formatCurrency } from "@/lib/utils";
import type { Order } from "@/lib/types/order";
import { CodeLink } from "../shared/CodeLink";
import { PaymentHistoryTable } from "../shared/PaymentHistoryTable";

/**
 * Phiếu thu của đơn, lấy từ chi tiết đơn đã tải (không gọi API riêng) nên luôn
 * khớp với "Khách đã trả" và tự làm mới cùng đơn.
 */
export function OrderPaymentsTab({ order }: { order: Order }) {
  const rows = (order.payments ?? [])
    .map((p) => ({ ...p, amount: Number(p.amount) }))
    .sort(
      (a, b) =>
        new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime() ||
        a.id - b.id
    );

  // Đơn cũ từ KiotViet: tiền ghi thẳng ở hóa đơn, đơn không có phiếu thu tương ứng.
  const unlisted =
    Number(order.paidAmount || 0) -
    rows.reduce((sum, p) => (p.status === 2 ? sum : sum + p.amount), 0);
  const invoices: { id: number; code: string }[] = order.invoices ?? [];
  const showInvoiceNote = unlisted > 1 && invoices.length > 0;

  if (rows.length === 0 && !showInvoiceNote) {
    return (
      <div className="text-center py-8 text-gray-500">
        Chưa có thanh toán nào
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.length > 0 && <PaymentHistoryTable rows={rows} />}
      {showInvoiceNote && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-600">
          {formatCurrency(unlisted)} khách đã trả không có phiếu thu ở đơn này,
          xem lịch sử thanh toán của hóa đơn:{" "}
          {invoices.map((invoice, index) => (
            <span key={invoice.id}>
              {index > 0 && ", "}
              <CodeLink entity="invoice" code={invoice.code} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
