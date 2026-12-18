"use client";

import { useRegisterPosInView } from "@/lib/store/posInView";
import { useRegisterCustomerInView } from "@/lib/store/customersInView";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useCancelInvoice,
  useInvoice,
  useUpdateInvoice,
} from "@/lib/hooks/useInvoices";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  MapPin,
  PackageCheck,
  Printer,
  Truck,
} from "lucide-react";
import * as XLSX from "xlsx-js-style";
import { styleDetailExportSheet } from "@/lib/utils/detail-export-style";
import { toast } from "sonner";
import {
  INVOICE_STATUS,
  INVOICE_STATUS_LABELS,
  InvoiceDetail,
} from "@/lib/types/invoice";
import Swal from "sweetalert2";
import { DeliveryBookingHistory } from "./DeliveryBookingHistory";
import { InvoicePackingSlipsTab } from "./InvoicePackingSlipsTab";
import { InvoicePaymentsTab } from "./InvoicePaymentsTab";
import { ShippingLabelA6Modal } from "./ShippingLabelA6Modal";
import { DeliveryBookingModal } from "./DeliveryBookingModal";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  printDeliverySlip,
  printEntity,
  printWarehouseExport,
} from "@/lib/utils/print";
import Link from "next/link";
import { DeliveryInfoCard } from "../shared/DeliveryInfoSection";
import { CodeLink } from "../shared/CodeLink";
import { MoreActionsMenu } from "../shared/MoreActionsMenu";
import { LineTypeBadge, PromotionLineName } from "../shared/LineTypeBadge";
import { ColdCargoBadge, ColdCargoSummary } from "../shared/ColdCargoBadge";
import { useCan, useIsAdmin } from "@/lib/hooks/useCan";
import { useInvoiceCashPackingLock } from "@/lib/hooks/useInvoiceCashPackingLock";
import { findAddressFromDelivery } from "@/lib/utils/customer-address";
import { deliveryChoiceText } from "@/lib/carriers/deliveryChoice";
import { formatMonthYear } from "@/components/ui/DatePickerInput";
import { PrintTemplateButton } from "@/components/print-templates/PrintTemplateButton";

interface InvoiceDetailRowProps {
  invoiceId: number;
  colSpan: number;
}

const getInvoiceStatusBadgeColor = (status: number) => {
  switch (status) {
    case INVOICE_STATUS.COMPLETED:
      return "bg-green-100 text-green-700";
    case INVOICE_STATUS.CANCELLED:
      return "bg-red-100 text-red-700";
    case INVOICE_STATUS.PROCESSING:
      return "bg-blue-100 text-blue-700";
    case INVOICE_STATUS.FAILED_DELIVERY:
      return "bg-yellow-100 text-yellow-700";
    case INVOICE_STATUS.PACKED:
      return "bg-orange-100 text-orange-700";
    case INVOICE_STATUS.LOADING:
      return "bg-purple-100 text-purple-700";
    case INVOICE_STATUS.DELIVERED:
      return "bg-teal-100 text-teal-700";
    case INVOICE_STATUS.RETURNED:
      return "bg-pink-100 text-pink-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
};

export function InvoiceDetailRow({
  invoiceId,
  colSpan,
}: InvoiceDetailRowProps) {
  const router = useRouter();
  const { data: invoice, isLoading } = useInvoice(invoiceId);
  useRegisterCustomerInView(
    invoice?.customer,
    `Hóa đơn ${invoice?.code ?? ""}`
  );
  useRegisterPosInView(
    invoice ? { type: "invoice", id: invoice.id, code: invoice.code } : null
  );
  const updateInvoice = useUpdateInvoice();
  const cancelInvoice = useCancelInvoice();
  const [isSaving, setIsSaving] = useState(false);
  const [description, setDescription] = useState("");
  const [showLabelA6, setShowLabelA6] = useState(false);
  const [showDeliveryBooking, setShowDeliveryBooking] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "info" | "deliveries" | "payments"
  >("info");

  const hasPermCancel = useCan("invoices", "cancel");
  const hasPermUpdate = useCan("invoices", "update");
  const hasPermUpdateFinalized = useCan("invoices", "update_finalized");
  const hasPermPrint = useCan("invoices", "print");
  const hasPermExport = useCan("invoices", "export");
  // Cột "Giá vốn" (bảng sản phẩm + file xuất) chỉ hiện khi có quyền này.
  const hasPermViewCost = useCan("invoices", "view_cost_price");

  const hasPermReportDelivered = useCan("invoices", "report_delivered");
  const isAdmin = useIsAdmin();
  const {
    data: hasActiveCashPackingSlip = false,
    isLoading: isCheckingCashPacking,
    isError: cashPackingCheckFailed,
  } = useInvoiceCashPackingLock(invoiceId);

  const wrapperRef = useRef<HTMLDivElement>(null);

  // Sticky wrapper theo chiều ngang scroll (clone từ OrderDetailRow)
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
  }, [invoice]);

  useEffect(() => {
    if (invoice) setDescription(invoice.description || "");
  }, [invoice]);

  const handleCancel = async () => {
    if (!invoice) return;
    const hasPayments = invoice.payments && invoice.payments.length > 0;

    if (hasPayments) {
      const result = await Swal.fire({
        title: "Xác nhận hủy hóa đơn",
        html: `
          <p>Hóa đơn này có <strong>${invoice.payments?.length || 0}</strong> phiếu thanh toán.</p>
          <p class="text-red-600 font-bold mt-2">Bạn có muốn hủy cả phiếu thanh toán không?</p>
        `,
        icon: "warning",
        showCancelButton: true,
        showDenyButton: true,
        confirmButtonText: "Có - Hủy phiếu thanh toán",
        denyButtonText: "Không - Giữ phiếu thanh toán",
        cancelButtonText: "Hủy bỏ",
        confirmButtonColor: "#dc2626",
        denyButtonColor: "#059669",
        cancelButtonColor: "#6b7280",
      });
      if (result.isDismissed) return;

      const cancelPayments = result.isConfirmed;
      try {
        setIsSaving(true);
        await cancelInvoice.mutateAsync({
          id: invoice.id,
          cancelPayments,
        });
        toast.success(
          cancelPayments
            ? "Đã hủy hóa đơn và phiếu thanh toán"
            : "Đã hủy hóa đơn, giữ nguyên phiếu thanh toán"
        );
      } catch {
        toast.error("Không thể hủy hóa đơn");
      } finally {
        setIsSaving(false);
      }
    } else {
      const result = await Swal.fire({
        title: "Xác nhận hủy hóa đơn",
        text: "Bạn có chắc chắn muốn hủy hóa đơn này?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Xác nhận",
        cancelButtonText: "Hủy bỏ",
        confirmButtonColor: "#dc2626",
        cancelButtonColor: "#6b7280",
      });
      if (result.isConfirmed) {
        try {
          setIsSaving(true);
          await cancelInvoice.mutateAsync({ id: invoice.id });
          toast.success("Đã hủy hóa đơn thành công");
        } catch {
          toast.error("Không thể hủy hóa đơn");
        } finally {
          setIsSaving(false);
        }
      }
    }
  };

  const handleSave = async () => {
    if (!invoice) return;
    try {
      setIsSaving(true);
      await updateInvoice.mutateAsync({
        id: invoice.id,
        data: { description },
      });
      toast.success("Lưu hóa đơn thành công");
    } catch {
      toast.error("Không thể lưu hóa đơn");
    } finally {
      setIsSaving(false);
    }
  };

  /** templateId: mẫu chọn trong nút "In ▾"; không truyền = mẫu mặc định. */
  const handlePrint = async (templateId?: number) => {
    if (!invoice) return;
    try {
      await printEntity("invoice", invoice.id, templateId);
      // Sau khi in hóa đơn xong (user đóng print dialog), tự động in phiếu giao hàng
      try {
        await printDeliverySlip("invoice", invoice.id);
      } catch (e: any) {
        toast.error(e?.message || "Không thể in phiếu giao hàng");
      }
    } catch (e: any) {
      toast.error(e?.message || "In thất bại");
    }
  };

  const handlePrintDelivery = async () => {
    if (!invoice) return;
    try {
      await printDeliverySlip("invoice", invoice.id);
    } catch (e: any) {
      toast.error(e?.message || "In phiếu giao hàng thất bại");
    }
  };

  const handlePrintWarehouseExport = async () => {
    if (!invoice) return;
    try {
      await printWarehouseExport(invoice.id);
    } catch (e: any) {
      toast.error(e?.message || "In phiếu xuất kho thất bại");
    }
  };

  const handleUpdateDeliveryAddress = async (
    wardName: string,
    cityName: string
  ) => {
    if (!invoice?.delivery) return;
    try {
      await updateInvoice.mutateAsync({
        id: invoice.id,
        data: {
          delivery: {
            receiver: invoice.delivery.receiver || "",
            contactNumber: invoice.delivery.contactNumber || "",
            address: invoice.delivery.address || "",
            locationName: cityName,
            wardName,
            noteForDriver: invoice.delivery.noteForDriver,
          },
        },
      });
      toast.success("Đã cập nhật địa chỉ giao hàng");
    } catch {
      toast.error("Không thể cập nhật địa chỉ");
    }
  };

  const handleProcessInvoice = () => {
    if (!invoice) return;
    router.push(`/ban-hang?invoiceId=${invoice.id}&from=hoa-don`);
  };

  const handleComplete = async () => {
    if (!invoice) return;
    const result = await Swal.fire({
      title: "Kết thúc hóa đơn",
      text: `Bạn có chắc chắn muốn chuyển hóa đơn ${invoice.code} sang Hoàn thành?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Xác nhận",
      cancelButtonText: "Hủy bỏ",
      confirmButtonColor: "#16a34a",
      cancelButtonColor: "#6b7280",
    });
    if (!result.isConfirmed) return;
    try {
      setIsSaving(true);
      await updateInvoice.mutateAsync({
        id: invoice.id,
        data: { status: INVOICE_STATUS.COMPLETED },
      });
      toast.success("Đã chuyển hóa đơn sang Hoàn thành");
    } catch {
      toast.error("Không thể kết thúc hóa đơn");
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkDelivered = async () => {
    if (!invoice) return;
    const result = await Swal.fire({
      title: "Đã báo đơn",
      text: `Bạn có chắc chắn muốn chuyển hóa đơn ${invoice.code} sang Giao thành công?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Xác nhận",
      cancelButtonText: "Hủy bỏ",
      confirmButtonColor: "#0d9488",
      cancelButtonColor: "#6b7280",
    });
    if (!result.isConfirmed) return;
    try {
      setIsSaving(true);
      await updateInvoice.mutateAsync({
        id: invoice.id,
        data: { status: INVOICE_STATUS.DELIVERED },
      });
      toast.success("Đã chuyển hóa đơn sang Giao thành công");
    } catch {
      toast.error("Không thể cập nhật trạng thái hóa đơn");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = () => {
    if (!invoice) return;
    router.push(`/ban-hang?copyInvoiceId=${invoice.id}`);
  };

  if (isLoading) {
    return (
      <tr className="bg-brand-soft">
        <td colSpan={colSpan} className="px-6 py-8">
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-brand" />
            <span className="text-gray-600">Đang tải thông tin hóa đơn...</span>
          </div>
        </td>
      </tr>
    );
  }

  if (!invoice) {
    return (
      <tr className="bg-red-50">
        <td colSpan={colSpan} className="px-6 py-4 text-center text-red-600">
          Không tìm thấy thông tin hóa đơn
        </td>
      </tr>
    );
  }

  // Có quyền Hủy thì được hủy mọi trạng thái chưa hủy.
  const canCancel = invoice.status !== INVOICE_STATUS.CANCELLED;
  // Hóa đơn đã Giao thành công / Hoàn thành: sửa nội dung cần thêm quyền
  // invoices:update_finalized (Lưu ghi chú / Kết thúc / Báo đơn không cần).
  const isFinalized =
    invoice.status === INVOICE_STATUS.DELIVERED ||
    invoice.status === INVOICE_STATUS.COMPLETED;
  const canProcess =
    invoice.status !== INVOICE_STATUS.CANCELLED &&
    (!isFinalized || hasPermUpdateFinalized);
  const cashPackingLockApplies =
    !isAdmin &&
    (isCheckingCashPacking ||
      cashPackingCheckFailed ||
      hasActiveCashPackingSlip);
  const customerDebt = Math.max(0, Number(invoice.debtAmount || 0));

  // Nút "Đã Báo Đơn":
  // - User: chỉ thấy khi hóa đơn CHƯA giao thành công.
  // - Admin: luôn thấy (kể cả đã Giao thành công / Hoàn thành / Hủy).
  const canReportDelivered =
    isAdmin || invoice.status !== INVOICE_STATUS.DELIVERED;
  const shippingFee =
    Number(
      (invoice as typeof invoice & { shippingFee?: number }).shippingFee
    ) || 0;

  // Nút "Kết thúc" chỉ ẩn khi hóa đơn đã Hoàn thành hoặc Đã hủy.
  // KHÔNG ẩn khi mới ở DELIVERED (Giao thành công) — vì sau khi "Đã Báo Đơn"
  // vẫn cần "Kết thúc" để chuyển sang Hoàn thành.
  const hideCompleteButton =
    invoice.status === INVOICE_STATUS.COMPLETED ||
    invoice.status === INVOICE_STATUS.CANCELLED;

  const getConditionLabel = (conditionType?: string) => {
    switch (conditionType) {
      case "damaged":
        return {
          text: "Bục rách",
          className: "bg-red-50 text-red-600 border-red-200",
        };
      case "near_expiry":
        return {
          text: "Cận date",
          className: "bg-amber-50 text-amber-600 border-amber-200",
        };
      default:
        return null;
    }
  };

  const returnOrderAmount = Number((invoice as any).returnOrderAmount) || 0;
  const remainingAmount = Number(invoice.grandTotal) - returnOrderAmount;
  const remainingDebt = Math.max(
    0,
    returnOrderAmount > 0
      ? remainingAmount - Number(invoice.paidAmount)
      : customerDebt
  );

  const handleExportFile = () => {
    try {
      // Cột "Giá vốn" chỉ có trong file khi user có quyền invoices:view_cost_price.
      // Đặt ngay sau "Số lượng" như trên màn hình. Dời cột thì sửa cùng lúc
      // header, itemRows và ws["!cols"] để không lệch.
      const header = [
        "Mã hàng",
        "Tên hàng",
        "Đơn vị tính",
        "Số lượng",
        ...(hasPermViewCost ? ["Giá vốn"] : []),
        "Đơn giá",
        "Giảm giá %",
        "Giảm giá",
        "Giá bán",
        "Thành tiền",
      ];

      const itemRows = (invoice.details ?? []).map((item: InvoiceDetail) => [
        item.product?.code ?? item.productCode ?? "",
        item.product?.name ?? item.productName ?? "",
        item.product?.unit ?? "",
        Number(item.quantity) || 0,
        ...(hasPermViewCost ? [Math.round(Number(item.costPrice) || 0)] : []),
        Number(item.price) || 0,
        Number(item.discountRatio ?? 0) || 0,
        Number(item.discount ?? 0) || 0,
        Number(item.price) - Number(item.discount || 0),
        Number(item.totalPrice) || 0,
      ]);

      // Dòng tổng kết: label ở cột áp chót, giá trị ở cột cuối.
      const blank: string[] = Array(header.length - 2).fill("");
      const summaryRows = [
        [
          ...blank,
          `Tổng tiền hàng (${invoice.details?.length ?? 0})`,
          Number(invoice.totalAmount) || 0,
        ],
        [...blank, "Giảm giá", Number(invoice.discount) || 0],
        ...(shippingFee > 0 ? [[...blank, "Phí ship", shippingFee]] : []),
        [...blank, "Tổng cộng", Number(invoice.grandTotal) || 0],
        [...blank, "Trả hàng", returnOrderAmount],
        [...blank, "Còn lại", remainingAmount],
        [...blank, "Khách đã trả", Number(invoice.paidAmount) || 0],
        [...blank, "Khách còn nợ", remainingDebt],
      ];

      // Dòng trống ngăn cách danh sách hàng với phần tổng kết.
      const aoa = [header, ...itemRows, [], ...summaryRows];

      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = [
        { wch: 12 }, // Mã hàng
        { wch: 45 }, // Tên hàng
        { wch: 12 }, // Đơn vị tính
        { wch: 10 }, // Số lượng
        ...(hasPermViewCost ? [{ wch: 14 }] : []), // Giá vốn
        { wch: 12 }, // Đơn giá
        { wch: 10 }, // Giảm giá %
        { wch: 12 }, // Giảm giá
        { wch: 20 }, // Giá bán
        { wch: 14 }, // Thành tiền
      ];

      // Number format cho các cột tiền/số lượng (từ "Số lượng" tới cột cuối).
      const range = XLSX.utils.decode_range(ws["!ref"] as string);
      const moneyCols = Array.from(
        { length: header.length - 3 },
        (_, i) => i + 3
      );
      for (let r = 1; r <= range.e.r; r++) {
        for (const c of moneyCols) {
          const cell = ws[XLSX.utils.encode_cell({ r, c })];
          if (cell && typeof cell.v === "number") cell.z = "#,##0";
        }
      }

      styleDetailExportSheet(
        ws,
        header.length,
        itemRows.length + 2,
        summaryRows.length
      );

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "ChiTietHoaDon");

      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
        now.getDate()
      )}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      XLSX.writeFile(wb, `ChiTietHoaDon_${invoice.code}_${stamp}.xlsx`);
    } catch (e: any) {
      toast.error(e?.message || "Xuất file thất bại");
    }
  };

  return (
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
              <div className="border-b border-gray-200 mb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-gray-900">
                      <CodeLink
                        entity="invoice"
                        code={invoice.code}
                        className="text-lg font-bold text-brand hover:underline"
                      />
                    </span>
                    <span className="text-gray-400">-</span>

                    {invoice.customer?.code ? (
                      <>
                        <Link
                          href={`/khach-hang?Code=${invoice.customer.code}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-lg font-semibold text-brand hover:underline"
                          onClick={(e) => e.stopPropagation()}>
                          {invoice?.customer?.name}
                        </Link>
                        <Link
                          href={`/khach-hang?Code=${invoice.customer.code}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-400 hover:text-brand transition-colors"
                          onClick={(e) => e.stopPropagation()}>
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                        <span
                          className={`ml-2 px-2 py-0.5 rounded text-xs font-medium ${getInvoiceStatusBadgeColor(invoice.status)}`}>
                          {INVOICE_STATUS_LABELS[
                            invoice.status as keyof typeof INVOICE_STATUS_LABELS
                          ] || "Không xác định"}
                        </span>
                      </>
                    ) : (
                      <span className="text-lg font-semibold text-gray-800">
                        Khách vãng lai
                      </span>
                    )}
                  </div>
                  <span className="text-sm text-gray-600 font-medium">
                    {invoice.branch?.name || "-"}
                  </span>
                </div>

                {/* Tabs */}
                <div className="flex gap-1 border-gray-100">
                  {[
                    { key: "info", label: "Thông tin" },
                    { key: "deliveries", label: "Lịch sử giao hàng" },
                    { key: "payments", label: "Lịch sử thanh toán" },
                  ].map((t) => (
                    <button
                      key={t.key}
                      onClick={() => setActiveTab(t.key as any)}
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

              {/* Tab content */}
              {activeTab === "info" && (
                <div className="space-y-4">
                  {/* Info grid 3 cols */}
                  <div className="grid grid-cols-3 gap-x-8 border-gray-200 pb-2 mb-2">
                    <div className="flex flex-col gap-2 mb-2 border-b pb-1">
                      <label className="block text-sm text-gray-500">
                        Người tạo:
                      </label>
                      <span className="block text-sm text-gray-900">
                        {invoice.creator?.name || "-"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 mb-2 border-b pb-1">
                      <label className="block text-sm text-gray-500">
                        Người bán:
                      </label>
                      <span className="block text-sm text-gray-900">
                        {invoice.soldBy?.name || invoice.creator?.name || "-"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 mb-2 border-b pb-1">
                      <label className="block text-sm text-gray-500">
                        Ngày bán:
                      </label>
                      <span className="block text-sm text-gray-900">
                        {formatDate(invoice.purchaseDate)}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 mb-2 border-b pb-1">
                      <label className="block text-sm text-gray-500 pr-1.5">
                        Bảng giá:
                      </label>
                      <span className="block text-sm text-gray-900">
                        {invoice.priceBookName || "Bảng giá chung"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 mb-2 border-b pb-1">
                      <label className="block text-sm text-gray-500">
                        Chi nhánh:
                      </label>
                      <span className="block text-sm text-gray-900">
                        {invoice.branch?.name || "-"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 mb-2 border-b pb-1">
                      <label className="block text-sm text-gray-500">
                        Phí ship:
                      </label>
                      <span className="block text-sm text-gray-900">
                        {formatCurrency(shippingFee)}
                      </span>
                    </div>
                    {/* <div className="flex items-center gap-2">
                      <label className="text-sm text-gray-500 whitespace-nowrap shrink-0">
                        Kênh bán:
                      </label>
                      <span className="flex-1 min-w-0 px-2.5 py-1.5 text-sm border border-gray-200 rounded bg-gray-50 truncate">
                        {invoice.saleChannelId || "Khác"}
                      </span>
                    </div> */}
                  </div>

                  {/* Delivery info */}
                  {deliveryChoiceText(invoice) && (
                    <div className="mb-2 flex items-start gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
                      <Truck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                      <span className="text-gray-500">Giao hàng:</span>
                      <span className="min-w-0 text-gray-900">
                        {deliveryChoiceText(invoice)}
                      </span>
                    </div>
                  )}
                  {invoice.delivery && (
                    <div className="space-y-2">
                      <DeliveryInfoCard
                        delivery={invoice.delivery}
                        customerAddresses={invoice.customer?.addresses}
                        selectedAddressId={
                          findAddressFromDelivery(
                            invoice.customer?.addresses,
                            invoice.delivery
                          )?.id ?? null
                        }
                        onUpdateToNewAddress={handleUpdateDeliveryAddress}
                      />
                      <div className="flex justify-end">
                        <button
                          onClick={handlePrintDelivery}
                          className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5">
                          <Printer className="w-3.5 h-3.5" />
                          In phiếu giao hàng
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-semibold text-gray-700">
                        Danh sách sản phẩm
                      </h4>
                    </div>
                    <ColdCargoSummary
                      items={invoice.details || []}
                      className="mb-3"
                    />
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <table className="w-full">
                        <thead>
                          <tr className="bg-gray-100 border-b border-gray-200">
                            <th className="px-[10px] py-2 text-center text-sm font-semibold text-gray-700  tracking-wider">
                              STT
                            </th>
                            <th className="px-[10px] py-2 text-left text-sm font-semibold text-gray-700  tracking-wider">
                              Mã hàng
                            </th>
                            <th className="px-[10px] py-2 text-left text-sm font-semibold text-gray-700  tracking-wider">
                              Tên hàng
                            </th>
                            <th className="px-[10px] py-2 text-center text-sm font-semibold text-gray-700  tracking-wider">
                              Số lượng
                            </th>
                            {hasPermViewCost && (
                              <th className="px-[10px] py-2 text-right text-sm font-semibold text-gray-700  tracking-wider">
                                Giá vốn
                              </th>
                            )}
                            <th className="px-[10px] py-2 text-right text-sm font-semibold text-gray-700  tracking-wider">
                              Đơn giá
                            </th>
                            <th className="px-[10px] py-2 text-right text-sm font-semibold text-gray-700  tracking-wider">
                              Giảm giá
                            </th>
                            <th className="px-[10px] py-2 text-right text-sm font-semibold text-gray-700  tracking-wider">
                              Giá bán
                            </th>
                            <th className="px-[10px] py-2 text-right text-sm font-semibold text-gray-700  tracking-wider">
                              Thành tiền
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {invoice.details?.map(
                            (item: InvoiceDetail, index: number) => {
                              return (
                                <tr
                                  key={index}
                                  className="hover:bg-gray-50 transition-colors">
                                  <td className="px-[10px] py-2 text-center">
                                    <span className="text-sm text-gray-900">
                                      {index + 1}
                                    </span>
                                  </td>
                                  <td className="px-[10px] py-2">
                                    {item.product?.code || item.productCode ? (
                                      <>
                                        <Link
                                          href={`/san-pham/danh-sach?Code=${item.product?.code || item.productCode}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-sm font-medium text-brand hover:underline"
                                          onClick={(e) => e.stopPropagation()}>
                                          {item.product?.code ||
                                            item.productCode}
                                        </Link>

                                        {(() => {
                                          const label = getConditionLabel(
                                            item.conditionType
                                          );
                                          if (!label) return null;
                                          const expiryMonth =
                                            item.conditionType ===
                                              "near_expiry" &&
                                            item.soldExpiryDate
                                              ? formatMonthYear(
                                                  item.soldExpiryDate
                                                )
                                              : "";
                                          return (
                                            <span
                                              className={`px-1.5 ml-1 py-0.5 text-xs rounded-full border ${label.className}`}>
                                              {label.text}
                                              {expiryMonth
                                                ? ` ${expiryMonth}`
                                                : ""}
                                            </span>
                                          );
                                        })()}
                                      </>
                                    ) : (
                                      <span>-</span>
                                    )}
                                  </td>
                                  <td className="px-[10px] py-2">
                                    <div className="flex items-center gap-1.5">
                                      <p className="text-sm font-medium text-gray-900">
                                        {item.product?.name || item.productName}
                                      </p>
                                      {item.product?.cargoType === "COLD" && (
                                        <ColdCargoBadge />
                                      )}
                                      <LineTypeBadge item={item} />
                                    </div>
                                    <PromotionLineName item={item} />
                                    {item.note && (
                                      <p className="text-sm text-gray-500 mt-1 italic">
                                        {item.note}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-[10px] py-2 text-center">
                                    <span className="text-sm font-medium text-gray-900">
                                      {item.quantity}
                                    </span>
                                  </td>
                                  {/* Thứ tự phải khớp <th> "Giá vốn" ở thead (sau Số lượng). */}
                                  {hasPermViewCost && (
                                    <td className="px-[10px] py-2 text-right">
                                      <span className="text-md text-gray-900">
                                        {formatCurrency(
                                          Math.round(
                                            Number(item.costPrice) || 0
                                          )
                                        )}
                                      </span>
                                    </td>
                                  )}
                                  <td className="px-[10px] py-2 text-right">
                                    <span className="text-md text-gray-900">
                                      {formatCurrency(Number(item.price))}
                                    </span>
                                  </td>
                                  <td className="px-[10px] py-2 text-right">
                                    <span className="text-md text-gray-900">
                                      {item.discount
                                        ? formatCurrency(Number(item.discount))
                                        : "-"}
                                    </span>
                                  </td>
                                  <td className="px-[10px] py-2 text-right">
                                    <span className="text-md text-gray-900">
                                      {formatCurrency(
                                        Number(item.price) -
                                          Number(item.discount || 0)
                                      )}
                                    </span>
                                  </td>
                                  <td className="px-[10px] py-2 text-right">
                                    <span className="text-md font-semibold text-brand">
                                      {formatCurrency(Number(item.totalPrice))}
                                    </span>
                                  </td>
                                </tr>
                              );
                            }
                          )}
                        </tbody>
                      </table>
                      {shippingFee > 0 && (
                        <div className="flex items-center justify-between px-[10px] py-2.5 bg-red-50 border-t-2 border-red-300">
                          <span className="text-base font-bold text-red-600">
                            Phí ship:
                          </span>
                          <span className="text-base font-bold text-red-600">
                            {formatCurrency(shippingFee)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Summary w-96 */}
                  <div className="flex gap-6">
                    {/* Ghi chú */}
                    <div className="flex-1">
                      <label className="block text-sm text-gray-500 mb-1.5">
                        Ghi chú hóa đơn:
                      </label>
                      <textarea
                        value={description}
                        onChange={(e) =>
                          setDescription(e.target.value.slice(0, 1000))
                        }
                        maxLength={1000}
                        className="w-full px-3 py-2 text-md border rounded bg-white resize-none"
                        rows={4}
                        placeholder="Nhập ghi chú..."
                      />
                    </div>

                    <div className="w-96">
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                        <div className="flex justify-between items-center text-md">
                          <span className="text-gray-600">
                            Tổng tiền hàng ({invoice.details?.length || 0}):
                          </span>
                          <span className="font-semibold text-gray-900">
                            {formatCurrency(Number(invoice.totalAmount))}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-md">
                          <span className="text-gray-600">Giảm giá:</span>
                          <span className="font-semibold text-gray-900">
                            {(() => {
                              const discountAmt = Number(invoice.discount);
                              const total = Number(invoice.totalAmount);
                              if (discountAmt <= 0 || total <= 0) {
                                return formatCurrency(discountAmt);
                              }
                              // Ưu tiên % đã lưu; fallback tính từ số tiền (HĐ cũ / HĐ từ đơn).
                              const stored = Number(invoice.discountRatio) || 0;
                              const pct =
                                stored > 0
                                  ? stored
                                  : Math.round(
                                      ((discountAmt / total) * 100 +
                                        Number.EPSILON) *
                                        100
                                    ) / 100;
                              return (
                                <>
                                  <span className="text-red-600 mr-1">
                                    ({pct}%)
                                  </span>
                                  {formatCurrency(discountAmt)}
                                </>
                              );
                            })()}
                          </span>
                        </div>
                        {shippingFee > 0 && (
                          <div className="flex justify-between items-center text-md">
                            <span className="text-gray-600">Phí ship:</span>
                            <span className="font-semibold text-gray-900">
                              {formatCurrency(shippingFee)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between items-center text-md pt-2 border-t border-gray-200">
                          <span className="text-gray-600">Tổng cộng:</span>
                          <span className="text-md font-bold text-brand">
                            {formatCurrency(Number(invoice.grandTotal))}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-md">
                          <span className="text-gray-600">Trả hàng:</span>
                          <span className="font-semibold text-orange-600">
                            -
                            {formatCurrency(
                              Number((invoice as any).returnOrderAmount)
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-md pt-2 border-t border-gray-200">
                          <span className="text-gray-600">Còn lại:</span>
                          <span className="text-md font-bold text-brand">
                            {formatCurrency(
                              Number(invoice.grandTotal) -
                                Number((invoice as any).returnOrderAmount)
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-md">
                          <span className="text-gray-600">Khách đã trả:</span>
                          <span className="font-semibold text-green-600">
                            {formatCurrency(Number(invoice.paidAmount))}
                          </span>
                        </div>
                        <div className="flex justify-between items-center rounded-b-lg border-t-2 border-red-200 pt-2">
                          <span className="text-lg font-bold text-gray-900">
                            Khách còn nợ:
                          </span>
                          <span className="text-lg font-bold text-red-600">
                            {formatCurrency(remainingDebt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "deliveries" && (
                <div className="space-y-4">
                  <InvoicePackingSlipsTab invoiceId={invoice.id} />
                  <div className="border-t pt-4">
                    <DeliveryBookingHistory invoiceId={invoice.id} />
                  </div>
                </div>
              )}
              {activeTab === "payments" && (
                <InvoicePaymentsTab invoiceId={invoice.id} />
              )}

              {/* Action footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 mt-4 border-t border-gray-200">
                <div className="flex gap-2">
                  {canCancel && hasPermCancel && !cashPackingLockApplies && (
                    <button
                      onClick={handleCancel}
                      disabled={isSaving}
                      className="px-3 py-1.5 text-sm font-medium text-white bg-red-600 rounded-full hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                      {isSaving ? "Đang xử lý..." : "Hủy"}
                    </button>
                  )}
                  <button
                    onClick={handleCopy}
                    title="Sao chép hóa đơn sang tab mới"
                    className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5 disabled:opacity-50">
                    <Copy className="w-3.5 h-3.5" />
                    Sao chép
                  </button>
                  <button
                    onClick={handleExportFile}
                    hidden={!hasPermExport}
                    className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5 disabled:opacity-50">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Xuất file
                  </button>
                </div>
                <div className="ml-auto flex flex-wrap justify-end gap-2">
                  {canProcess && hasPermUpdate && !cashPackingLockApplies && (
                    <button
                      onClick={handleProcessInvoice}
                      disabled={isSaving}
                      className="px-3 py-1.5 text-sm font-medium text-white bg-brand rounded-full hover:bg-brand-dark transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                      Xử lý hóa đơn
                    </button>
                  )}
                  <button
                    onClick={handleSave}
                    disabled={isSaving}
                    hidden={!hasPermUpdate}
                    className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    {isSaving ? "Đang lưu..." : "Lưu"}
                  </button>
                  {hasPermPrint &&
                    invoice.status !== INVOICE_STATUS.CANCELLED && (
                      <>
                        <button
                          onClick={handlePrintWarehouseExport}
                          className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5">
                          <Printer className="w-3.5 h-3.5" />
                          In phiếu xuất kho
                        </button>
                        <button
                          onClick={() => setShowLabelA6(true)}
                          className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5">
                          <Printer className="w-3.5 h-3.5" />
                          In tem A6
                        </button>
                      </>
                    )}
                  {hasPermPrint && (
                    <PrintTemplateButton
                      templateFor="invoice"
                      onPrint={handlePrint}
                    />
                  )}
                  <MoreActionsMenu
                    actions={[
                      canReportDelivered &&
                        hasPermReportDelivered && {
                          label: "Đã Báo Đơn",
                          icon: PackageCheck,
                          onClick: handleMarkDelivered,
                          disabled: isSaving,
                        },
                      !hideCompleteButton && {
                        label: "Kết thúc",
                        icon: CheckCircle2,
                        onClick: handleComplete,
                        disabled: isSaving,
                      },
                      hasPermUpdate &&
                        invoice.status !== INVOICE_STATUS.CANCELLED && {
                          label: "Đặt Xe Giao Hàng",
                          icon: Truck,
                          onClick: () => setShowDeliveryBooking(true),
                        },
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        {showDeliveryBooking && (
          <DeliveryBookingModal
            invoices={[invoice]}
            onClose={() => setShowDeliveryBooking(false)}
          />
        )}
        {showLabelA6 && (
          <ShippingLabelA6Modal
            invoice={invoice}
            onClose={() => setShowLabelA6(false)}
          />
        )}
      </td>
    </tr>
  );
}
