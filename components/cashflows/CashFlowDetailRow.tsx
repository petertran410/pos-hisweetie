"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  useCashFlow,
  useRelatedInvoicePayments,
  useCancelCashFlow,
} from "@/lib/hooks/useCashflows";
import { ExternalLink, Loader2, Pencil, Printer } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { printEntity } from "@/lib/utils/print";
import Swal from "sweetalert2";
import { useAuthStore } from "@/lib/store/auth";
import { EditCashFlowModal } from "./EditCashFlowModal";
import { CodeLink } from "../shared/CodeLink";
import { useCan } from "@/lib/hooks/useCan";

// Bố cục và class theo InvoiceDetailRow (khung viền brand, header + tab, lưới
// thông tin 3 cột, bảng con, nút bo tròn ở chân).

interface CashFlowDetailRowProps {
  cashFlowId: number;
  colSpan: number;
}

const getStatusColor = (status: number) => {
  switch (status) {
    case 0:
      return "bg-green-100 text-green-700";
    case 2:
      return "bg-red-100 text-red-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
};

const getStatusText = (status: number, isReceipt: boolean) => {
  switch (status) {
    case 0:
      return isReceipt ? "Đã thu" : "Đã chi";
    case 2:
      return "Đã hủy";
    default:
      return "Đang xử lý";
  }
};

const getMethodText = (method: string) => {
  const map: Record<string, string> = {
    cash: "Tiền mặt",
    transfer: "Chuyển khoản",
    ewallet: "Ví điện tử",
  };
  return map[method] || method || "-";
};

const formatDateTime = (dateString: string) => {
  if (!dateString) return "-";
  return new Date(dateString).toLocaleString("vi-VN");
};

const formatCNY = (value: number) => `${formatNumber(value, "en-US")} CNY`;

// Class dùng chung cho các bảng con (giống bảng "Danh sách sản phẩm" ở hóa đơn)
const SUB_TABLE_BOX = "border border-gray-200 rounded-lg overflow-hidden";
const SUB_TH = "px-[10px] py-2 text-sm font-semibold text-gray-700";
const SUB_TD = "px-[10px] py-2 text-sm text-gray-900";
const SUB_TITLE = "text-sm font-semibold text-gray-700 mb-2";
const BADGE = "px-2 py-0.5 rounded text-xs font-medium";
const BTN_SECONDARY =
  "px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed";

// Mã chứng từ hiện khi bấm vào số tiền (mã TTHD / mã cấn trừ)
function CodesTooltip({
  id,
  codes,
  amount,
  openId,
  onToggle,
}: {
  id: string;
  codes: string;
  amount: number;
  openId: string | null;
  onToggle: (id: string | null) => void;
}) {
  return (
    <div className="relative inline-block">
      <span
        className="cursor-pointer font-medium text-green-600 hover:underline decoration-dotted"
        title={codes}
        onClick={(e) => {
          e.stopPropagation();
          onToggle(openId === id ? null : id);
        }}>
        {formatCurrency(amount)}
      </span>
      {openId === id && (
        <div className="absolute z-10 bottom-full right-0 mb-1 px-2.5 py-1.5 bg-gray-900 text-white text-xs rounded shadow-lg whitespace-nowrap">
          {codes}
          <div className="absolute top-full right-3 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900" />
        </div>
      )}
    </div>
  );
}

export function CashFlowDetailRow({
  cashFlowId,
  colSpan,
}: CashFlowDetailRowProps) {
  const { data: cashFlow, isLoading } = useCashFlow(cashFlowId);
  const { data: relatedPayments } = useRelatedInvoicePayments(cashFlowId);
  const invoicePayments: any[] = relatedPayments?.invoicePayments || [];
  const payableAllocations: any[] = relatedPayments?.payableAllocations || [];
  const orderPayments: any[] = relatedPayments?.orderPayments || [];
  const debtOffsets: any[] = relatedPayments?.debtOffsets || [];
  const purchaseOrderPayments: any[] =
    relatedPayments?.purchaseOrderPayments || [];
  const orderSupplierPayments: any[] =
    relatedPayments?.orderSupplierPayments || [];

  const canUpdateCashFlow = useCan("cash_flows", "update");
  const canDeleteCashFlow = useCan("cash_flows", "delete");
  const canPrintCashFlow = useCan("cash_flows", "print");

  const mergedInvoices = useMemo(() => {
    const map = new Map<
      number,
      {
        invoiceId: number;
        invoiceCode: string;
        grandTotal: number;
        paidAmount: number;
        debtAmount: number;
        status: number;
        latestDate: string;
        payments: any[];
        offsets: any[];
      }
    >();

    for (const p of invoicePayments) {
      const invId = p.invoice?.id;
      if (!invId) continue;
      if (!map.has(invId)) {
        map.set(invId, {
          invoiceId: invId,
          invoiceCode: p.invoice.code,
          grandTotal: Number(p.invoice.grandTotal || 0),
          paidAmount: Number(p.invoice.paidAmount || 0),
          debtAmount: Number(p.invoice.debtAmount || 0),
          status: p.invoice.status,
          latestDate: p.paymentDate,
          payments: [],
          offsets: [],
        });
      }
      map.get(invId)!.payments.push(p);
    }

    for (const o of debtOffsets) {
      const invId = o.invoice?.id;
      if (!invId) continue;
      if (!map.has(invId)) {
        map.set(invId, {
          invoiceId: invId,
          invoiceCode: o.invoice.code,
          grandTotal: Number(o.invoice.grandTotal || 0),
          paidAmount: Number(o.invoice.paidAmount || 0),
          debtAmount: Number(o.invoice.debtAmount || 0),
          status: o.invoice.status,
          latestDate: o.refundConfirmedAt,
          payments: [],
          offsets: [],
        });
      }
      map.get(invId)!.offsets.push(o);
    }

    return Array.from(map.values());
  }, [invoicePayments, debtOffsets]);
  const hasInvoicePayments =
    payableAllocations.length > 0 ||
    invoicePayments.length > 0 ||
    orderPayments.length > 0 ||
    debtOffsets.length > 0 ||
    purchaseOrderPayments.length > 0 ||
    orderSupplierPayments.length > 0;
  const cancelCashFlow = useCancelCashFlow();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<"info" | "invoices">("info");
  const [isPrinting, setIsPrinting] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [visibleTooltipId, setVisibleTooltipId] = useState<string | null>(null);

  // Khung chi tiết rộng đúng bằng vùng cuộn ngang và đứng yên khi cuộn (sticky),
  // giống InvoiceDetailRow.
  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    let scrollEl: HTMLElement | null = el.parentElement;
    while (scrollEl) {
      const ox = getComputedStyle(scrollEl).overflowX;
      if (ox === "auto" || ox === "scroll") break;
      scrollEl = scrollEl.parentElement;
    }
    if (!scrollEl) return;
    const setWidth = () => {
      const next = `${scrollEl!.clientWidth}px`;
      if (el.style.width !== next) el.style.width = next;
    };
    setWidth();
    let rafId = 0;
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(setWidth);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [cashFlow]);

  const handleCancel = async () => {
    if (!cashFlow) return;
    const result = await Swal.fire({
      title: `Xác nhận hủy ${cashFlow.isReceipt ? "phiếu thu" : "phiếu chi"}`,
      text: `Bạn có chắc muốn hủy ${cashFlow.code}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Xác nhận hủy",
      cancelButtonText: "Đóng",
    });
    if (!result.isConfirmed) return;
    try {
      await cancelCashFlow.mutateAsync(cashFlow.id);
      toast.success(`Đã hủy ${cashFlow.code}`);
    } catch {
      toast.error("Hủy phiếu thất bại");
    }
  };

  const handlePrint = async () => {
    if (!cashFlow) return;
    setIsPrinting(true);
    try {
      await printEntity("cashflows", cashFlow.id);
    } catch (err: any) {
      toast.error(err?.message || "In thất bại");
    } finally {
      setIsPrinting(false);
    }
  };

  if (isLoading) {
    return (
      <tr className="bg-brand-soft">
        <td colSpan={colSpan} className="px-6 py-8">
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-brand" />
            <span className="text-gray-600">Đang tải thông tin phiếu...</span>
          </div>
        </td>
      </tr>
    );
  }

  if (!cashFlow) {
    return (
      <tr className="bg-red-50">
        <td colSpan={colSpan} className="px-6 py-4 text-center text-red-600">
          Không tìm thấy thông tin phiếu
        </td>
      </tr>
    );
  }

  // Derived values
  const partnerName =
    cashFlow.customer?.name ||
    cashFlow.supplier?.name ||
    cashFlow.partnerName ||
    null;
  const partnerLink =
    cashFlow.partnerType === "C" && cashFlow.customer?.code
      ? { entity: "customer" as const, code: cashFlow.customer.code }
      : cashFlow.partnerType === "S" && cashFlow.supplier?.code
        ? { entity: "supplier" as const, code: cashFlow.supplier.code }
        : null;

  const isCancelled = cashFlow.status === 2;
  const isAdmin = user?.roles?.some(
    (r: string) => r === "Admin" || r === "Super Admin"
  );
  const canCancel = !isCancelled && isAdmin;
  const isForeign = cashFlow.partnerType === "S" && cashFlow.currency === "CNY";

  const phone =
    cashFlow.customer?.contactNumber ||
    cashFlow.supplier?.contactNumber ||
    cashFlow.contactNumber;
  const address = cashFlow.address
    ? [
        cashFlow.customer?.invoiceAddress,
        cashFlow.customer?.invoiceCityName,
        cashFlow.customer?.invoiceWardName,
      ]
        .filter(Boolean)
        .join(" - ") || cashFlow.address
    : null;

  // Lưới thông tin 3 cột — chỉ thêm trường có dữ liệu
  const infoItems: { label: string; value: React.ReactNode }[] = [
    {
      label: cashFlow.isReceipt ? "Người thu:" : "Người chi:",
      value:
        cashFlow.collectorName ||
        cashFlow.collector?.name ||
        cashFlow.creatorName ||
        cashFlow.creator?.name ||
        "-",
    },
    { label: "Thời gian:", value: formatDateTime(cashFlow.transDate) },
    {
      label: "Chi nhánh:",
      value: cashFlow.branchName || cashFlow.branch?.name || "-",
    },
    {
      label: "Loại phiếu:",
      value: cashFlow.isReceipt ? "Phiếu thu" : "Phiếu chi",
    },
    {
      label: "Số tiền:",
      value: (
        <>
          <span
            className={`font-semibold ${
              cashFlow.isReceipt ? "text-green-600" : "text-red-600"
            }`}>
            {cashFlow.isReceipt ? "+" : "-"}
            {formatCurrency(Number(cashFlow.amount))}
          </span>
          {isForeign && cashFlow.foreignAmount != null && (
            <span className="ml-1 text-xs text-gray-500">
              ({formatCNY(Number(cashFlow.foreignAmount))})
            </span>
          )}
        </>
      ),
    },
    {
      label: cashFlow.isReceipt ? "Loại thu:" : "Loại chi:",
      value: cashFlow.cashFlowGroupName || cashFlow.cashFlowGroup?.name || "-",
    },
    { label: "Phương thức:", value: getMethodText(cashFlow.method) },
    ...(cashFlow.account
      ? [
          {
            label: "Tài khoản ngân hàng:",
            value: `${cashFlow.account.bankCode} - ${cashFlow.account.accountNumber}`,
          },
        ]
      : []),
    ...(cashFlow.sepayReferenceCode
      ? [{ label: "Mã tham chiếu:", value: cashFlow.sepayReferenceCode }]
      : []),
    ...(isForeign
      ? [
          {
            label: "Loại tiền tệ:",
            value: "CNY (¥) — Nhà cung cấp nước ngoài",
          },
          {
            label: "Tỉ giá VND/CNY (snapshot):",
            value: formatNumber(Number(cashFlow.exchangeRate || 1), "en-US"),
          },
        ]
      : []),
    ...(isForeign && cashFlow.foreignAmount != null
      ? [
          {
            label: "Số tiền ngoại tệ:",
            value: formatCNY(Number(cashFlow.foreignAmount)),
          },
        ]
      : []),
    ...(partnerName
      ? [
          {
            label: cashFlow.isReceipt ? "Đối tượng nộp:" : "Đối tượng nhận:",
            value: partnerName,
          },
        ]
      : []),
    ...(phone ? [{ label: "Số điện thoại:", value: phone }] : []),
    ...(address ? [{ label: "Địa chỉ:", value: address }] : []),
  ];

  return (
    <>
      <tr>
        <td
          colSpan={colSpan}
          className="border-b-2 border-l-2 border-r-2 border-brand p-0 bg-gray-50">
          <div
            ref={wrapperRef}
            className="sticky left-0 bg-gray-50"
            style={{ width: 0 }}>
            <div className="bg-white border border-gray-200 overflow-hidden">
              <div className="p-4">
                {/* ── Header + tabs ── */}
                <div className="border-b border-gray-200 mb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-gray-900">
                        <CodeLink
                          entity="cashflow"
                          code={cashFlow.code}
                          className="text-lg font-bold text-brand hover:underline"
                        />
                      </span>
                      <span className="text-gray-400">-</span>
                      {partnerName && partnerLink ? (
                        <>
                          <CodeLink
                            entity={partnerLink.entity}
                            code={partnerLink.code}
                            label={partnerName}
                            className="text-lg font-semibold text-brand hover:underline"
                          />
                          <CodeLink
                            entity={partnerLink.entity}
                            code={partnerLink.code}
                            label={<ExternalLink className="w-4 h-4" />}
                            className="text-gray-400 hover:text-brand transition-colors"
                          />
                        </>
                      ) : (
                        <span className="text-lg font-semibold text-gray-800">
                          {partnerName || "Không xác định"}
                        </span>
                      )}
                      <span
                        className={`ml-2 ${BADGE} ${getStatusColor(cashFlow.status)}`}>
                        {getStatusText(cashFlow.status, cashFlow.isReceipt)}
                      </span>
                    </div>
                    <span className="text-sm text-gray-600 font-medium">
                      {cashFlow.branchName || cashFlow.branch?.name || "-"}
                    </span>
                  </div>

                  <div className="flex gap-1">
                    {[
                      { key: "info", label: "Thông tin" },
                      { key: "invoices", label: "Mã phiếu liên quan" },
                    ].map((t) => (
                      <button
                        key={t.key}
                        onClick={() =>
                          setActiveTab(t.key as "info" | "invoices")
                        }
                        className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                          activeTab === t.key
                            ? "border-brand text-brand"
                            : "border-transparent text-gray-600 hover:text-gray-900"
                        }`}>
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* ── Tab: Thông tin ── */}
                {activeTab === "info" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-x-8 pb-2">
                      {infoItems.map((item) => (
                        <div
                          key={item.label}
                          className="flex flex-col gap-2 mb-2 border-b pb-1">
                          <label className="block text-sm text-gray-500">
                            {item.label}
                          </label>
                          <span className="block text-sm text-gray-900">
                            {item.value}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="block text-sm text-gray-500 mb-1.5">
                        Ghi chú:
                      </label>
                      <div className="w-full px-3 py-2 text-sm border border-gray-200 rounded bg-gray-50 min-h-[60px] text-gray-900 whitespace-pre-wrap">
                        {cashFlow.description || (
                          <span className="text-gray-400">Chưa có ghi chú</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Tab: Mã phiếu liên quan ── */}
                {activeTab === "invoices" && (
                  <div className="space-y-4">
                    {!hasInvoicePayments ? (
                      <div className="py-10 text-center text-sm text-gray-400">
                        Không có hóa đơn hay đơn hàng liên quan
                      </div>
                    ) : (
                      <>
                        {/* Hóa đơn liên quan (thanh toán + cấn trừ) */}
                        {mergedInvoices.length > 0 && (
                          <div>
                            <h4 className={SUB_TITLE}>Hóa đơn liên quan</h4>
                            <div className={SUB_TABLE_BOX}>
                              <table className="w-full">
                                <thead>
                                  <tr className="bg-gray-100 border-b border-gray-200">
                                    <th className={`${SUB_TH} text-left`}>
                                      Hóa đơn
                                    </th>
                                    <th className={`${SUB_TH} text-left`}>
                                      Thời gian
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Giá trị HĐ
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Đã thu trước
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Giá trị
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Còn cần thu
                                    </th>
                                    <th className={`${SUB_TH} text-center`}>
                                      Trạng thái
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                  {mergedInvoices.map((row) => {
                                    const totalPayment = row.payments.reduce(
                                      (s: number, p: any) =>
                                        s + Number(p.amount),
                                      0
                                    );
                                    const totalOffset = row.offsets.reduce(
                                      (s: number, o: any) =>
                                        s + Number(o.refundAmount),
                                      0
                                    );
                                    const hasPayments = row.payments.length > 0;
                                    const hasOffsets = row.offsets.length > 0;
                                    const paymentCodes = row.payments
                                      .map((p: any) => p.code)
                                      .join(", ");
                                    const offsetCodes = row.offsets
                                      .map((o: any) => o.code)
                                      .join(", ");
                                    // "Đã thu trước": có cấn trừ → tiền cấn trừ,
                                    // không → paidAmount - totalPayment
                                    const daThuTruoc = hasOffsets
                                      ? totalOffset
                                      : row.paidAmount - totalPayment;

                                    return (
                                      <tr
                                        key={`merged-${row.invoiceId}`}
                                        className="hover:bg-gray-50 transition-colors">
                                        <td className={SUB_TD}>
                                          <CodeLink
                                            entity="invoice"
                                            code={row.invoiceCode}
                                          />
                                        </td>
                                        <td className={SUB_TD}>
                                          {formatDateTime(row.latestDate)}
                                        </td>
                                        <td className={`${SUB_TD} text-right`}>
                                          {formatCurrency(row.grandTotal)}
                                        </td>
                                        <td className={`${SUB_TD} text-right`}>
                                          {hasOffsets ? (
                                            <CodesTooltip
                                              id={`ctn-${row.invoiceId}`}
                                              codes={offsetCodes}
                                              amount={daThuTruoc}
                                              openId={visibleTooltipId}
                                              onToggle={setVisibleTooltipId}
                                            />
                                          ) : (
                                            formatCurrency(daThuTruoc)
                                          )}
                                        </td>
                                        <td className={`${SUB_TD} text-right`}>
                                          {hasPayments ? (
                                            <CodesTooltip
                                              id={`ip-${row.invoiceId}`}
                                              codes={paymentCodes}
                                              amount={totalPayment}
                                              openId={visibleTooltipId}
                                              onToggle={setVisibleTooltipId}
                                            />
                                          ) : (
                                            <span className="text-gray-400">
                                              -
                                            </span>
                                          )}
                                        </td>
                                        <td className={`${SUB_TD} text-right`}>
                                          {formatCurrency(row.debtAmount)}
                                        </td>
                                        <td className={`${SUB_TD} text-center`}>
                                          <span
                                            className={`${BADGE} ${
                                              row.status === 1
                                                ? "bg-green-100 text-green-700"
                                                : "bg-yellow-100 text-yellow-700"
                                            }`}>
                                            {row.status === 1
                                              ? "Hoàn thành"
                                              : "Đang xử lý"}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Đơn hàng liên quan */}
                        {orderPayments.length > 0 && (
                          <div>
                            <h4 className={SUB_TITLE}>Đơn hàng liên quan</h4>
                            <div className={SUB_TABLE_BOX}>
                              <table className="w-full">
                                <thead>
                                  <tr className="bg-gray-100 border-b border-gray-200">
                                    <th className={`${SUB_TH} text-left`}>
                                      Mã đơn hàng
                                    </th>
                                    <th className={`${SUB_TH} text-left`}>
                                      Thời gian
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Giá trị ĐH
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Đã thu trước
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Giá trị thu
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Còn cần thu
                                    </th>
                                    <th className={`${SUB_TH} text-center`}>
                                      Trạng thái
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                  {orderPayments.map((payment: any) => (
                                    <tr
                                      key={payment.id}
                                      className="hover:bg-gray-50 transition-colors">
                                      <td className={SUB_TD}>
                                        <CodeLink
                                          entity="order"
                                          code={payment.order?.code}
                                        />
                                      </td>
                                      <td className={SUB_TD}>
                                        {formatDateTime(payment.paymentDate)}
                                      </td>
                                      <td className={`${SUB_TD} text-right`}>
                                        {formatCurrency(
                                          Number(payment.order?.grandTotal || 0)
                                        )}
                                      </td>
                                      <td className={`${SUB_TD} text-right`}>
                                        {formatCurrency(
                                          Number(
                                            payment.order?.paidAmount || 0
                                          ) - Number(payment.amount)
                                        )}
                                      </td>
                                      <td
                                        className={`${SUB_TD} text-right font-medium text-green-600`}>
                                        {formatCurrency(Number(payment.amount))}
                                      </td>
                                      <td className={`${SUB_TD} text-right`}>
                                        {formatCurrency(
                                          Number(payment.order?.debtAmount || 0)
                                        )}
                                      </td>
                                      <td className={`${SUB_TD} text-center`}>
                                        <span
                                          className={`${BADGE} ${
                                            payment.order?.orderStatus ===
                                            "completed"
                                              ? "bg-green-100 text-green-700"
                                              : payment.order?.orderStatus ===
                                                  "cancelled"
                                                ? "bg-red-100 text-red-700"
                                                : "bg-yellow-100 text-yellow-700"
                                          }`}>
                                          {payment.order?.orderStatus ===
                                          "completed"
                                            ? "Hoàn thành"
                                            : payment.order?.orderStatus ===
                                                "cancelled"
                                              ? "Đã hủy"
                                              : "Đang xử lý"}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Phiếu gửi sản xuất liên quan */}
                        {payableAllocations.length > 0 && (
                          <div>
                            <h4 className={SUB_TITLE}>
                              Phiếu gửi sản xuất liên quan
                            </h4>
                            <div className={SUB_TABLE_BOX}>
                              <table className="w-full">
                                <thead>
                                  <tr className="bg-gray-100 border-b border-gray-200">
                                    <th className={`${SUB_TH} text-left`}>
                                      Phiếu
                                    </th>
                                    <th className={`${SUB_TH} text-left`}>
                                      Nguồn
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Tiền phân bổ
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Còn nợ
                                    </th>
                                    <th className={`${SUB_TH} text-center`}>
                                      Trạng thái
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                  {payableAllocations.map((row) => (
                                    <tr
                                      key={row.id}
                                      className="hover:bg-gray-50 transition-colors">
                                      <td className={SUB_TD}>
                                        <CodeLink
                                          entity="production"
                                          code={row.targetCode}
                                        />
                                      </td>
                                      <td className={SUB_TD}>
                                        {row.source === "credit"
                                          ? "Cấn ứng trước"
                                          : "Tiền mới"}
                                      </td>
                                      <td className={`${SUB_TD} text-right`}>
                                        {formatCurrency(Number(row.amount))}
                                      </td>
                                      <td className={`${SUB_TD} text-right`}>
                                        {formatCurrency(
                                          Number(
                                            row.production?.debtAmount ?? 0
                                          )
                                        )}
                                      </td>
                                      <td className={`${SUB_TD} text-center`}>
                                        <span
                                          className={`${BADGE} ${
                                            row.status === 2
                                              ? "bg-red-100 text-red-700"
                                              : "bg-green-100 text-green-700"
                                          }`}>
                                          {row.status === 2
                                            ? "Đã hủy"
                                            : "Đã phân bổ"}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Phiếu nhập hàng (PN) liên quan */}
                        {purchaseOrderPayments.length > 0 && (
                          <div>
                            <h4 className={SUB_TITLE}>
                              Phiếu nhập hàng liên quan
                            </h4>
                            <div className={SUB_TABLE_BOX}>
                              <table className="w-full">
                                <thead>
                                  <tr className="bg-gray-100 border-b border-gray-200">
                                    <th className={`${SUB_TH} text-left`}>
                                      Mã phiếu nhập
                                    </th>
                                    <th className={`${SUB_TH} text-left`}>
                                      Thời gian
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Giá trị PN
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Đã trả trước
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Giá trị chi
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Còn cần trả
                                    </th>
                                    <th className={`${SUB_TH} text-center`}>
                                      Trạng thái
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                  {purchaseOrderPayments.map((payment: any) => {
                                    const isForeignPO =
                                      isForeign &&
                                      payment.foreignAmount != null &&
                                      payment.exchangeRate != null;
                                    // PN NCC nước ngoài: CNY ở dòng chính, VND
                                    // ở dòng phụ.
                                    const formatAmount = (vnd: number) => {
                                      if (!isForeignPO)
                                        return formatCurrency(vnd);
                                      const cny =
                                        vnd / Number(payment.exchangeRate);
                                      return (
                                        <div className="flex flex-col items-end leading-tight">
                                          <span>{formatCNY(cny)}</span>
                                          <span className="text-xs text-gray-400 font-normal">
                                            ({formatCurrency(vnd)})
                                          </span>
                                        </div>
                                      );
                                    };
                                    return (
                                      <tr
                                        key={payment.id}
                                        className="hover:bg-gray-50 transition-colors">
                                        <td className={SUB_TD}>
                                          <CodeLink
                                            entity="purchase-order"
                                            code={payment.purchaseOrder?.code}
                                          />
                                        </td>
                                        <td className={SUB_TD}>
                                          {formatDateTime(payment.paymentDate)}
                                        </td>
                                        <td className={`${SUB_TD} text-right`}>
                                          {formatAmount(
                                            Number(
                                              payment.purchaseOrder?.subTotal ||
                                                payment.purchaseOrder?.total ||
                                                0
                                            )
                                          )}
                                        </td>
                                        <td className={`${SUB_TD} text-right`}>
                                          {formatAmount(
                                            Number(
                                              payment.purchaseOrder
                                                ?.paidAmount || 0
                                            ) - Number(payment.amount)
                                          )}
                                        </td>
                                        <td
                                          className={`${SUB_TD} text-right font-medium text-red-600`}>
                                          {isForeignPO ? (
                                            <div className="flex flex-col items-end leading-tight">
                                              <span>
                                                {formatCNY(
                                                  Number(payment.foreignAmount)
                                                )}
                                              </span>
                                              <span className="text-xs text-gray-400 font-normal">
                                                (
                                                {formatCurrency(
                                                  Number(payment.amount)
                                                )}
                                                )
                                              </span>
                                            </div>
                                          ) : (
                                            formatCurrency(
                                              Number(payment.amount)
                                            )
                                          )}
                                        </td>
                                        <td className={`${SUB_TD} text-right`}>
                                          {formatAmount(
                                            Number(
                                              payment.purchaseOrder
                                                ?.debtAmount || 0
                                            )
                                          )}
                                        </td>
                                        <td className={`${SUB_TD} text-center`}>
                                          <span
                                            className={`${BADGE} ${
                                              payment.purchaseOrder?.status ===
                                              1
                                                ? "bg-green-100 text-green-700"
                                                : payment.purchaseOrder
                                                      ?.status === 2
                                                  ? "bg-red-100 text-red-700"
                                                  : "bg-yellow-100 text-yellow-700"
                                            }`}>
                                            {payment.purchaseOrder
                                              ?.statusValue ||
                                              (payment.purchaseOrder?.status ===
                                              1
                                                ? "Đã nhập hàng"
                                                : payment.purchaseOrder
                                                      ?.status === 2
                                                  ? "Đã hủy"
                                                  : "Phiếu tạm")}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Phiếu đặt hàng nhập (PDN) liên quan */}
                        {orderSupplierPayments.length > 0 && (
                          <div>
                            <h4 className={SUB_TITLE}>
                              Phiếu đặt hàng nhập liên quan
                            </h4>
                            <div className={SUB_TABLE_BOX}>
                              <table className="w-full">
                                <thead>
                                  <tr className="bg-gray-100 border-b border-gray-200">
                                    <th className={`${SUB_TH} text-left`}>
                                      Mã PDN
                                    </th>
                                    <th className={`${SUB_TH} text-left`}>
                                      Thời gian
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Giá trị PDN
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Đã trả trước
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Giá trị chi
                                    </th>
                                    <th className={`${SUB_TH} text-right`}>
                                      Còn cần trả
                                    </th>
                                    <th className={`${SUB_TH} text-center`}>
                                      Trạng thái
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                  {orderSupplierPayments.map((payment: any) => (
                                    <tr
                                      key={payment.id}
                                      className="hover:bg-gray-50 transition-colors">
                                      <td className={SUB_TD}>
                                        <CodeLink
                                          entity="order-supplier"
                                          code={payment.orderSupplier?.code}
                                        />
                                      </td>
                                      <td className={SUB_TD}>
                                        {formatDateTime(payment.paymentDate)}
                                      </td>
                                      <td className={`${SUB_TD} text-right`}>
                                        {formatCurrency(
                                          Number(
                                            payment.orderSupplier?.subTotal ||
                                              payment.orderSupplier?.total ||
                                              0
                                          )
                                        )}
                                      </td>
                                      <td className={`${SUB_TD} text-right`}>
                                        {formatCurrency(
                                          Number(
                                            payment.orderSupplier?.paidAmount ||
                                              0
                                          ) - Number(payment.amount)
                                        )}
                                      </td>
                                      <td
                                        className={`${SUB_TD} text-right font-medium text-red-600`}>
                                        {formatCurrency(Number(payment.amount))}
                                      </td>
                                      <td className={`${SUB_TD} text-right`}>
                                        {formatCurrency(
                                          Number(
                                            payment.orderSupplier
                                              ?.supplierDebt || 0
                                          )
                                        )}
                                      </td>
                                      <td className={`${SUB_TD} text-center`}>
                                        <span
                                          className={`${BADGE} ${
                                            payment.orderSupplier?.status === 3
                                              ? "bg-green-100 text-green-700"
                                              : payment.orderSupplier
                                                    ?.status === 4
                                                ? "bg-red-100 text-red-700"
                                                : "bg-yellow-100 text-yellow-700"
                                          }`}>
                                          {payment.orderSupplier?.statusValue ||
                                            "Chưa xác định"}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* ── Footer actions ── */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-4 mt-4 border-t border-gray-200">
                  <div className="flex gap-2">
                    {canCancel && canDeleteCashFlow && (
                      <button
                        onClick={handleCancel}
                        disabled={cancelCashFlow.isPending}
                        className="px-3 py-1.5 text-sm font-medium text-white bg-red-600 rounded-full hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                        {cancelCashFlow.isPending ? "Đang xử lý..." : "Hủy"}
                      </button>
                    )}
                  </div>
                  <div className="ml-auto flex flex-wrap justify-end gap-2">
                    {!isCancelled && canUpdateCashFlow && (
                      <button
                        onClick={() => setShowEditModal(true)}
                        className={BTN_SECONDARY}>
                        <Pencil className="w-3.5 h-3.5" />
                        Chỉnh sửa
                      </button>
                    )}
                    {canPrintCashFlow && (
                      <button
                        onClick={handlePrint}
                        disabled={isPrinting || isCancelled}
                        className={BTN_SECONDARY}>
                        <Printer className="w-3.5 h-3.5" />
                        {isPrinting ? "Đang in..." : "In"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </td>
      </tr>
      {/* Edit Modal */}
      {showEditModal && (
        <EditCashFlowModal
          cashFlow={cashFlow}
          invoicePayments={invoicePayments || []}
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          onCancelCashFlow={() => {
            setShowEditModal(false);
            handleCancel();
          }}
        />
      )}
    </>
  );
}
