"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useCashFlow,
  useRelatedInvoicePayments,
  useCancelCashFlow,
} from "@/lib/hooks/useCashflows";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CreditCard,
  Hash,
  Landmark,
  Loader2,
  MapPin,
  Phone,
  Printer,
  Tag,
  User,
} from "lucide-react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { printEntity } from "@/lib/utils/print";
import { useAuthStore } from "@/lib/store/auth";
import { useCan } from "@/lib/hooks/useCan";
import type { CashFlowRelatedPaymentsResponse } from "@/lib/types/cashflow";
import { CodeLink } from "../shared/CodeLink";
import { EditCashFlowModal } from "./EditCashFlowModal";

// Chi tiết phiếu thu/chi trên điện thoại — làm theo InvoicesMobileDetailSheet
// (toàn màn hình, thẻ thông tin, thanh nút cố định ở đáy).

interface CashFlowsMobileDetailSheetProps {
  cashFlowId: number;
  onClose: () => void;
}

// Dòng thanh toán liên quan (API trả dạng Record<string, unknown>).
type RelatedPayment = {
  id?: number;
  amount?: number | string;
  refundAmount?: number | string;
  targetCode?: string;
  invoice?: { code?: string };
  order?: { code?: string };
  purchaseOrder?: { code?: string };
  orderSupplier?: { code?: string };
};

type RelatedRow = {
  key: string;
  entity:
    "invoice" | "order" | "production" | "purchase-order" | "order-supplier";
  code?: string;
  label: string;
  amount: number;
};

const METHOD_TEXT: Record<string, string> = {
  cash: "Tiền mặt",
  transfer: "Chuyển khoản",
  ewallet: "Ví điện tử",
};

const formatDateTime = (d?: string) =>
  d ? new Date(d).toLocaleString("vi-VN") : "-";

const formatCNY = (value: number) => `${formatNumber(value, "en-US")} CNY`;

const statusBadge = (status: number) =>
  status === 0
    ? "bg-green-100 text-green-700"
    : status === 2
      ? "bg-red-100 text-red-700"
      : "bg-gray-100 text-gray-700";

const statusLabel = (status: number, isReceipt: boolean) =>
  status === 0
    ? isReceipt
      ? "Đã thu"
      : "Đã chi"
    : status === 2
      ? "Đã hủy"
      : "Đang xử lý";

// Một dòng trong thẻ thông tin: nhãn (kèm icon) bên trái, giá trị bên phải
function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-sm text-gray-400 flex items-center gap-1.5 flex-shrink-0">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
      </span>
      <span className="text-sm font-medium text-gray-800 text-right min-w-0 break-words">
        {children}
      </span>
    </div>
  );
}

export function CashFlowsMobileDetailSheet({
  cashFlowId,
  onClose,
}: CashFlowsMobileDetailSheetProps) {
  const { data: cashFlow, isLoading } = useCashFlow(cashFlowId);
  const { data: relatedPayments } = useRelatedInvoicePayments(cashFlowId);
  const cancelCashFlow = useCancelCashFlow();
  const { user } = useAuthStore();
  const canUpdateCashFlow = useCan("cash_flows", "update");
  const canDeleteCashFlow = useCan("cash_flows", "delete");
  const canPrintCashFlow = useCan("cash_flows", "print");
  const [showEditModal, setShowEditModal] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  // Khóa cuộn nền khi sheet mở
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Mã chứng từ liên quan — cùng nguồn với tab "Mã phiếu liên quan" ở desktop
  const relatedRows = useMemo<RelatedRow[]>(() => {
    const list = (key: keyof CashFlowRelatedPaymentsResponse) =>
      (relatedPayments?.[key] ?? []) as unknown as RelatedPayment[];
    const rows: RelatedRow[] = [];
    const push = (
      key: keyof CashFlowRelatedPaymentsResponse,
      entity: RelatedRow["entity"],
      label: string,
      code: (p: RelatedPayment) => string | undefined,
      amount: (p: RelatedPayment) => number
    ) =>
      list(key).forEach((p, i) =>
        rows.push({
          key: `${key}-${p.id ?? i}`,
          entity,
          code: code(p),
          label,
          amount: amount(p),
        })
      );
    push(
      "invoicePayments",
      "invoice",
      "Hóa đơn",
      (p) => p.invoice?.code,
      (p) => Number(p.amount || 0)
    );
    push(
      "debtOffsets",
      "invoice",
      "Cấn trừ",
      (p) => p.invoice?.code,
      (p) => Number(p.refundAmount || 0)
    );
    push(
      "orderPayments",
      "order",
      "Đơn hàng",
      (p) => p.order?.code,
      (p) => Number(p.amount || 0)
    );
    push(
      "payableAllocations",
      "production",
      "Phiếu sản xuất",
      (p) => p.targetCode,
      (p) => Number(p.amount || 0)
    );
    push(
      "purchaseOrderPayments",
      "purchase-order",
      "Phiếu nhập",
      (p) => p.purchaseOrder?.code,
      (p) => Number(p.amount || 0)
    );
    push(
      "orderSupplierPayments",
      "order-supplier",
      "Đặt hàng nhập",
      (p) => p.orderSupplier?.code,
      (p) => Number(p.amount || 0)
    );
    return rows;
  }, [relatedPayments]);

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
      onClose();
    } catch {
      toast.error("Hủy phiếu thất bại");
    }
  };

  const handlePrint = async () => {
    if (!cashFlow) return;
    setIsPrinting(true);
    try {
      await printEntity("cashflows", cashFlow.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "In thất bại");
    } finally {
      setIsPrinting(false);
    }
  };

  const isCancelled = cashFlow?.status === 2;
  // Giống desktop: chỉ Admin / Super Admin có quyền xóa mới hủy được phiếu.
  const isAdmin = user?.roles?.some(
    (r: string) => r === "Admin" || r === "Super Admin"
  );
  const canCancel = !!cashFlow && !isCancelled && isAdmin && canDeleteCashFlow;
  const canEdit = !!cashFlow && !isCancelled && canUpdateCashFlow;

  const partnerName =
    cashFlow?.customer?.name ||
    cashFlow?.supplier?.name ||
    cashFlow?.partnerName ||
    null;
  const isForeign =
    cashFlow?.partnerType === "S" && cashFlow?.currency === "CNY";
  const phone =
    cashFlow?.customer?.contactNumber ||
    cashFlow?.supplier?.contactNumber ||
    cashFlow?.contactNumber;
  const address = cashFlow?.address
    ? [
        cashFlow.customer?.invoiceAddress,
        cashFlow.customer?.invoiceCityName,
        cashFlow.customer?.invoiceWardName,
      ]
        .filter(Boolean)
        .join(" - ") || cashFlow.address
    : null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex flex-col bg-white animate-in slide-in-from-right duration-200">
        {/* ── Header ── */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 flex-shrink-0">
          <button
            onClick={onClose}
            aria-label="Quay lại"
            className="p-2 -ml-1 rounded-full hover:bg-gray-100 active:scale-95 transition-all flex-shrink-0">
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </button>
          {isLoading || !cashFlow ? (
            <div className="h-6 w-40 bg-gray-100 rounded-lg animate-pulse" />
          ) : (
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="text-base font-bold text-gray-900 flex-shrink-0">
                <CodeLink entity="cashflow" code={cashFlow.code} />
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${statusBadge(cashFlow.status)}`}>
                {statusLabel(cashFlow.status, cashFlow.isReceipt)}
              </span>
            </div>
          )}
        </div>

        {/* ── Scrollable content ── */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-20 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-brand" />
              <span className="text-sm text-gray-400">
                Đang tải thông tin phiếu...
              </span>
            </div>
          ) : !cashFlow ? (
            <div className="py-20 text-center text-sm text-red-500">
              Không tìm thấy thông tin phiếu
            </div>
          ) : (
            <div className="px-4 py-4 space-y-4 pb-6">
              {/* ── Người nộp/nhận + chi nhánh ── */}
              <div className="min-w-0">
                <p className="font-bold text-gray-900 text-base leading-tight">
                  {partnerName || "Không xác định"}
                </p>
                <p className="text-sm text-gray-500 mt-0.5">
                  {cashFlow.isReceipt ? "Phiếu thu" : "Phiếu chi"}
                  {(cashFlow.branchName || cashFlow.branch?.name) &&
                    ` · Chi nhánh ${cashFlow.branchName || cashFlow.branch?.name}`}
                </p>
              </div>

              {/* ── Số tiền ── */}
              <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between">
                <span className="text-sm text-gray-500">Số tiền</span>
                <div className="text-right">
                  <p
                    className={`text-lg font-bold leading-tight ${
                      cashFlow.isReceipt ? "text-green-600" : "text-red-600"
                    }`}>
                    {cashFlow.isReceipt ? "+" : "-"}
                    {formatCurrency(Number(cashFlow.amount))}
                  </p>
                  {isForeign && cashFlow.foreignAmount != null && (
                    <p className="text-xs text-gray-400 mt-0.5">
                      {formatCNY(Number(cashFlow.foreignAmount))} · tỉ giá{" "}
                      {formatNumber(
                        Number(cashFlow.exchangeRate || 1),
                        "en-US"
                      )}
                    </p>
                  )}
                </div>
              </div>

              {/* ── Thông tin ── */}
              <div className="bg-gray-50 rounded-2xl p-4 space-y-3">
                <InfoRow
                  icon={User}
                  label={cashFlow.isReceipt ? "Người thu" : "Người chi"}>
                  {cashFlow.collectorName ||
                    cashFlow.collector?.name ||
                    cashFlow.creatorName ||
                    cashFlow.creator?.name ||
                    "-"}
                </InfoRow>
                <InfoRow icon={Calendar} label="Thời gian">
                  {formatDateTime(cashFlow.transDate)}
                </InfoRow>
                <InfoRow
                  icon={Tag}
                  label={cashFlow.isReceipt ? "Loại thu" : "Loại chi"}>
                  {cashFlow.cashFlowGroupName ||
                    cashFlow.cashFlowGroup?.name ||
                    "-"}
                </InfoRow>
                <InfoRow icon={CreditCard} label="Phương thức">
                  {METHOD_TEXT[cashFlow.method] || cashFlow.method || "-"}
                </InfoRow>
                {cashFlow.account && (
                  <InfoRow icon={Landmark} label="Tài khoản NH">
                    {cashFlow.account.bankCode} -{" "}
                    {cashFlow.account.accountNumber}
                  </InfoRow>
                )}
                {cashFlow.sepayReferenceCode && (
                  <InfoRow icon={Hash} label="Mã tham chiếu">
                    {cashFlow.sepayReferenceCode}
                  </InfoRow>
                )}
                {(cashFlow.branchName || cashFlow.branch?.name) && (
                  <InfoRow icon={Building2} label="Chi nhánh">
                    {cashFlow.branchName || cashFlow.branch?.name}
                  </InfoRow>
                )}
                {phone && (
                  <InfoRow icon={Phone} label="Số điện thoại">
                    {phone}
                  </InfoRow>
                )}
                {address && (
                  <InfoRow icon={MapPin} label="Địa chỉ">
                    {address}
                  </InfoRow>
                )}
              </div>

              {/* ── Mã phiếu liên quan ── */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2.5">
                  Mã phiếu liên quan ({relatedRows.length})
                </p>
                {relatedRows.length === 0 ? (
                  <div className="bg-gray-50 rounded-2xl py-6 text-center text-sm text-gray-400">
                    Không có hóa đơn hay đơn hàng liên quan
                  </div>
                ) : (
                  <div className="space-y-2">
                    {relatedRows.map((row) => (
                      <div
                        key={row.key}
                        className="bg-white border border-gray-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-semibold text-brand">
                            <CodeLink entity={row.entity} code={row.code} />
                          </span>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 flex-shrink-0">
                            {row.label}
                          </span>
                        </div>
                        <span
                          className={`text-sm font-bold flex-shrink-0 ${
                            cashFlow.isReceipt
                              ? "text-green-600"
                              : "text-red-600"
                          }`}>
                          {formatCurrency(row.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ── Ghi chú ── */}
              {cashFlow.description && (
                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3">
                  <p className="text-xs text-amber-500 font-medium mb-1">
                    Ghi chú
                  </p>
                  <p className="text-sm text-amber-800 whitespace-pre-wrap">
                    {cashFlow.description}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Action bar (cố định ở đáy) ── */}
        {cashFlow && (canCancel || canEdit || canPrintCashFlow) && (
          <div className="flex-shrink-0 border-t border-gray-100 bg-white px-4 py-3 flex items-center gap-2">
            {canCancel && (
              <button
                onClick={handleCancel}
                disabled={cancelCashFlow.isPending}
                className="px-3.5 py-2.5 text-sm font-medium text-white bg-red-500 rounded-xl hover:bg-red-600 active:scale-95 transition-all disabled:opacity-50 flex-shrink-0">
                {cancelCashFlow.isPending ? "Đang hủy..." : "Hủy"}
              </button>
            )}
            {canEdit && (
              <button
                onClick={() => setShowEditModal(true)}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-brand rounded-xl hover:bg-brand-dark active:scale-95 transition-all truncate">
                Chỉnh sửa
              </button>
            )}
            {canPrintCashFlow && (
              <button
                onClick={handlePrint}
                disabled={isPrinting || isCancelled}
                aria-label="In phiếu"
                className="ml-auto p-2.5 text-gray-500 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-50 flex-shrink-0">
                {isPrinting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {showEditModal && cashFlow && (
        <EditCashFlowModal
          cashFlow={cashFlow}
          invoicePayments={relatedPayments?.invoicePayments ?? []}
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
