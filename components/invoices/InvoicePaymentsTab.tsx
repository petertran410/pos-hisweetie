"use client";

import { useQuery } from "@tanstack/react-query";
import { invoicesApi } from "@/lib/api/invoices";
import { Loader2 } from "lucide-react";
import {
  PaymentHistoryTable,
  type PaymentHistoryRow,
} from "../shared/PaymentHistoryTable";

interface InvoicePaymentsTabProps {
  invoiceId: number;
}

export function InvoicePaymentsTab({ invoiceId }: InvoicePaymentsTabProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["invoice-payments", invoiceId],
    queryFn: () => invoicesApi.getInvoicePayments(invoiceId),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-brand" />
      </div>
    );
  }

  const payments = data || [];

  if (payments.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        Chưa có thanh toán nào
      </div>
    );
  }

  const displayRows: PaymentHistoryRow[] = [];

  const tttuhd = payments.filter((p: any) => p.code.startsWith("TTTUHD"));
  const othersRaw = payments.filter((p: any) => !p.code.startsWith("TTTUHD"));

  // Hiển thị từng TTTUHD riêng, ưu tiên sourceOrderPaymentCode nếu có
  tttuhd.forEach((p: any) => {
    const displayCode = p.sourceOrderPaymentCode ?? p.code;
    const isSourceLinked = !!p.sourceOrderPaymentCode;
    displayRows.push({
      code: displayCode,
      paymentDate: p.paymentDate,
      amount: Number(p.amount),
      paymentMethod: p.paymentMethod,
      status: p.status,
      isTTTUHD: true,
      isSourceLinked,
    });
  });

  const others = othersRaw.map((p: any) => {
    const isFromCustomerPayment = p.cashFlow && !p.cashFlow.code.includes("HD");
    return {
      code: isFromCustomerPayment ? p.cashFlow.code : p.code,
      paymentDate: p.paymentDate,
      amount: Number(p.amount),
      paymentMethod: p.paymentMethod,
      status: p.status,
      cashFlow: p.cashFlow,
      isTTTUHD: false,
      isFromCustomerPayment,
      isCTN: !!p.isCTN,
    };
  });

  displayRows.push(...others);

  return <PaymentHistoryTable rows={displayRows} />;
}
