"use client";

import { CustomerSearch } from "./CustomerSearch";
import { CustomerDebtLine } from "./CustomerDebtLine";
import { CartItem, DeliveryInfo } from "@/app/(dashboard)/ban-hang/page";
import { useAuthStore } from "@/lib/store/auth";
import { useBranchStore } from "@/lib/store/branch";
import {
  MapPin,
  User,
  Phone,
  House,
  MoreVertical,
  Check,
  ChevronDown,
  XIcon,
  Search,
  Package,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { MultiPaymentModal } from "./MultiPaymentModal";
import { DeliveryAddressDropdown } from "./DeliveryAddressDropdown";
import { DeliveryCarrierSelect } from "./DeliveryCarrierSelect";
import { deliveryAreaOf } from "@/lib/carriers/deliveryArea";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import { UnitPicker } from "./UnitPicker";
import { LoadingButton } from "@/components/ui/LoadingButton";
import { NumericInput } from "@/components/ui/NumericInput";
import {
  formatNumber as formatDisplayNumber,
  formatNumberInput,
  parseNumberInput,
} from "@/lib/utils";
import { ShippingFeeHistoryTooltip } from "./ShippingFeeHistoryTooltip";
import { roundMoney, sumLineTotals } from "@/lib/utils/line-vat";

interface InvoiceCartProps {
  cartItems: CartItem[];
  selectedCustomer: any;
  onSelectCustomer: (customer: any) => void;
  useCOD: boolean;
  selectedPriceBookId: number | null;
  selectedPriceBookName?: string | null;
  onSelectPriceBook: (
    priceBookId: number | null,
    priceBookName: string | null,
  ) => void;
  onUseCODChange: (useCOD: boolean) => void;
  paymentAmount: number;
  onPaymentAmountChange: (amount: number) => void;
  paymentNoteType: "cash" | "transfer" | null;
  onPaymentNoteTypeChange: (type: "cash" | "transfer") => void;
  paymentNoteAmount: number | null;
  onPaymentNoteAmountChange: (amount: number | null) => void;
  onPaymentMethodsChange?: (
    methods: Array<{ method: string; amount: number }>,
  ) => void;
  onCreateOrder: (payments?: Array<{ method: string; amount: number }>) => void;
  onSaveOrder: (payments?: Array<{ method: string; amount: number }>) => void;
  onPayment?: () => void;
  discount: number;
  discountRatio: number;
  shippingFee: number;
  onDiscountChange?: (discount: number) => void;
  onDiscountRatioChange?: (discountRatio: number) => void;
  onShippingFeeChange: (shippingFee: number) => void;
  deliveryInfo: DeliveryInfo;
  onDeliveryInfoChange: (info: DeliveryInfo) => void;
  isEditMode?: boolean;
  isCreatingFromOrder?: boolean;
  existingOrder?: any;
  documentType?: "order" | "invoice";
  onSelectAddress?: (address: any) => void;
  selectedAddressId?: number | null;
  soldById: number | null;
  onSellerChange: (id: number | null) => void;
  canEditSeller?: boolean;
  canViewPayment?: boolean;
  canEditPayment?: boolean;
  isSubmitting?: boolean;
  className?: string;
}

function SellerDropdown({
  users,
  soldById,
  currentUserId,
  currentUserName,
  onChange,
}: {
  users: Array<{ id: number; name: string }>;
  soldById: number | null;
  currentUserId: number;
  currentUserName: string;
  onChange: (id: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(""); // ← thêm
  const ref = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null); // ← thêm

  // Đóng khi click ngoài — giữ nguyên
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Reset search + auto-focus khi mở dropdown — thêm mới
  useEffect(() => {
    if (open) {
      setSearch("");
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open]);

  const effectiveId = soldById ?? currentUserId;
  const selected = users.find((u) => u.id === effectiveId);
  const displayName = selected?.name ?? currentUserName;
  const isOverridden = soldById !== null && soldById !== currentUserId;

  // Filter theo search — thêm mới
  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div ref={ref} className="relative min-w-[140px] lg:min-w-[180px]">
      {" "}
      {/* ← tăng min-w */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => e.key === "Enter" && setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 border rounded-lg px-2 py-1 text-sm cursor-pointer transition-colors select-none ${
          open ? "border-brand ring-2 ring-brand-soft" : "hover:border-gray-400"
        } bg-white`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <User className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
          <span
            className={`truncate ${
              isOverridden ? "text-brand font-medium" : "text-gray-700"
            }`}
          >
            {displayName}
          </span>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {isOverridden && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              className="text-gray-300 hover:text-gray-500 p-0.5 rounded"
            >
              <XIcon className="w-3 h-3" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>
      </div>
      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg min-w-[220px]">
          {" "}
          {/* ← bỏ right-0, thêm min-w-[220px] */}
          {/* Search input — thêm mới */}
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm người bán..."
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
          </div>
          {/* Danh sách — dùng filteredUsers thay users */}
          <div className="max-h-52 overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
            {filteredUsers.length > 0 ? (
              filteredUsers.map((u, idx) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    onChange(
                      u.id === currentUserId && soldById === null ? null : u.id,
                    );
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm text-left transition-colors ${
                    u.id === effectiveId ? "bg-brand-soft" : "hover:bg-gray-50"
                  } ${idx > 0 ? "border-t border-gray-50" : ""}`}
                >
                  <span className="flex-1 truncate">{u.name}</span>
                  {u.id === effectiveId && (
                    <Check className="w-3.5 h-3.5 text-brand flex-shrink-0" />
                  )}
                </button>
              ))
            ) : (
              <div className="px-3 py-4 text-sm text-gray-500 text-center">
                Không tìm thấy
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function InvoiceCart({
  cartItems,
  selectedCustomer,
  onSelectCustomer,
  selectedPriceBookId,
  onSelectPriceBook,
  selectedPriceBookName,
  useCOD,
  onUseCODChange,
  paymentAmount,
  onPaymentAmountChange,
  paymentNoteType,
  onPaymentNoteTypeChange,
  paymentNoteAmount,
  onPaymentNoteAmountChange,
  onPaymentMethodsChange,
  onCreateOrder,
  onSaveOrder,
  onPayment,
  discount,
  discountRatio,
  shippingFee,
  onDiscountChange,
  onDiscountRatioChange,
  onShippingFeeChange,
  deliveryInfo,
  onDeliveryInfoChange,
  isEditMode = false,
  isCreatingFromOrder = false,
  existingOrder,
  documentType,
  onSelectAddress,
  selectedAddressId,
  soldById,
  onSellerChange,
  canEditSeller = true,
  canViewPayment = true,
  canEditPayment = true,
  isSubmitting = false,
  className,
}: InvoiceCartProps) {
  const { data: usersForFilter = [] } = useUsersForFilter();
  const { user } = useAuthStore();
  const { selectedBranch } = useBranchStore();
  const [paymentDisplayValue, setPaymentDisplayValue] = useState("");
  const [showMultiPaymentModal, setShowMultiPaymentModal] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState<
    Array<{
      method: string;
      amount: number;
    }>
  >([]);
  const [discountMode, setDiscountMode] = useState<"amount" | "percent">(
    discountRatio > 0 ? "percent" : "amount",
  );
  const [amountDraft, setAmountDraft] = useState(() =>
    discount > 0 ? discount.toLocaleString("en-US") : "",
  );
  const [percentDraft, setPercentDraft] = useState(() =>
    discountRatio > 0 ? String(discountRatio) : "",
  );
  const [shippingFeeDraft, setShippingFeeDraft] = useState(() =>
    formatNumberInput(String(shippingFee || 0)),
  );
  const isShippingFeeFocusedRef = useRef(false);
  const lastPushedDiscountRef = useRef<{
    discount: number;
    ratio: number;
  } | null>(null);

  useEffect(() => {
    const lastPushed = lastPushedDiscountRef.current;
    if (
      lastPushed &&
      Math.abs(lastPushed.discount - discount) < 0.01 &&
      Math.abs(lastPushed.ratio - discountRatio) < 0.01
    ) {
      return;
    }
    setAmountDraft(discount > 0 ? discount.toLocaleString("en-US") : "");
    setPercentDraft(discountRatio > 0 ? String(discountRatio) : "");
  }, [discount, discountRatio]);

  useEffect(() => {
    if (!isShippingFeeFocusedRef.current) {
      setShippingFeeDraft(formatNumberInput(String(shippingFee || 0)));
    }
  }, [shippingFee]);

  const handleShippingFeeChange = (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits === "") {
      setShippingFeeDraft("");
      onShippingFeeChange(0);
      return;
    }

    const amount = parseNumberInput(digits);
    if (!Number.isFinite(amount) || amount < 0) return;
    setShippingFeeDraft(formatNumberInput(digits));
    onShippingFeeChange(amount);
  };

  const handleShippingFeeBlur = () => {
    isShippingFeeFocusedRef.current = false;
    const amount = parseNumberInput(shippingFeeDraft);
    const normalized = Number.isFinite(amount) && amount >= 0 ? amount : 0;
    setShippingFeeDraft(formatNumberInput(String(normalized)));
    onShippingFeeChange(normalized);
  };

  const formatNumber = (value: number): string => {
    if (!value) return "";
    return value.toLocaleString("en-US");
  };

  const handleMultiPaymentConfirm = (
    payments: Array<{
      method: string;
      amount: number;
    }>,
  ) => {
    const total = payments.reduce((sum, p) => sum + p.amount, 0);
    setPaymentMethods(payments);
    onPaymentAmountChange(total);
    setPaymentDisplayValue(total.toLocaleString("en-US"));

    if (onPaymentMethodsChange) {
      onPaymentMethodsChange(payments);
    }
  };

  const handlePaymentInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    const onlyNumbers = inputValue.replace(/[^\d]/g, "");

    if (onlyNumbers === "") {
      setPaymentDisplayValue("");
      onPaymentAmountChange(0);
      return;
    }

    const numericValue = parseInt(onlyNumbers, 10);
    onPaymentAmountChange(numericValue);
    setPaymentDisplayValue(formatNumber(numericValue));
  };

  const handlePaymentInputBlur = () => {
    if (paymentAmount === 0) {
      setPaymentDisplayValue("");
    }
  };

  const handleDiscountInputChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const inputValue = e.target.value;

    if (discountMode === "amount") {
      const onlyNumbers = inputValue.replace(/[^\d]/g, "");
      setAmountDraft(
        onlyNumbers ? formatNumber(parseInt(onlyNumbers, 10)) : "",
      );

      if (!onlyNumbers) {
        setPercentDraft("");
        lastPushedDiscountRef.current = { discount: 0, ratio: 0 };
        onDiscountChange?.(0);
        onDiscountRatioChange?.(0);
        return;
      }

      const amount = parseInt(onlyNumbers, 10);
      // User đã sửa ô tiền: tiền trở thành nguồn dữ liệu, % cũ mất hiệu lực.
      setPercentDraft("");
      lastPushedDiscountRef.current = { discount: amount, ratio: 0 };
      onDiscountChange?.(amount);
      onDiscountRatioChange?.(0);
      return;
    }

    // % cho phép tối đa 2 chữ số thập phân; chỉ chấp nhận một dấu chấm.
    let cleaned = inputValue.replace(/[^\d.]/g, "");
    const firstDot = cleaned.indexOf(".");
    if (firstDot !== -1) {
      cleaned =
        cleaned.slice(0, firstDot + 1) +
        cleaned.slice(firstDot + 1).replace(/\./g, "");
      const [integer, decimal = ""] = cleaned.split(".");
      cleaned = `${integer}.${decimal.slice(0, 2)}`;
    }

    if (cleaned === "" || cleaned === ".") {
      setPercentDraft(cleaned);
      setAmountDraft("");
      lastPushedDiscountRef.current = { discount: 0, ratio: 0 };
      onDiscountChange?.(0);
      onDiscountRatioChange?.(0);
      return;
    }

    const percent = Math.min(parseFloat(cleaned), 100);
    const displayPercent = percent === 100 ? "100" : cleaned;
    const amount = (subtotal * percent) / 100;
    // User đã sửa ô %: % trở thành nguồn dữ liệu và ghi đè số tiền cũ.
    setPercentDraft(displayPercent);
    setAmountDraft(formatNumber(amount));
    lastPushedDiscountRef.current = { discount: amount, ratio: percent };
    onDiscountRatioChange?.(percent);
    onDiscountChange?.(amount);
  };

  const handleDiscountModeToggle = () => {
    // Chỉ đổi ô đang xem. Không reset, không convert, không ghi state parent.
    setDiscountMode((mode) => (mode === "amount" ? "percent" : "amount"));
  };

  const calculateSubtotal = () => sumLineTotals(cartItems);

  const subtotal = useMemo(() => {
    // Thành tiền dòng đã gồm GTGT dòng (nếu có) — xem lib/utils/line-vat.ts
    return sumLineTotals(cartItems);
  }, [cartItems]);

  // Tổng SL (đơn vị gốc, gồm cả quà KM) — quantity luôn lưu đơn vị gốc, "Thùng" chỉ là hiển thị.
  const totalQuantity = useMemo(
    () => cartItems.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0),
    [cartItems],
  );

  // Mode %: giữ nguyên %, tính lại số tiền khi tổng tiền hàng đổi (thêm/bớt SP).
  // Mode tiền: không đụng gì — số tiền user nhập giữ nguyên.
  useEffect(() => {
    if (discountRatio <= 0) return;
    const nextAmount = roundMoney((subtotal * discountRatio) / 100);
    if (Math.abs(nextAmount - discount) < 0.01) return;
    onDiscountChange?.(nextAmount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, discountRatio]);

  const effectiveDiscount =
    discount > 0 ? discount : roundMoney((subtotal * discountRatio) / 100);
  const totalAmount = roundMoney(subtotal - effectiveDiscount + shippingFee);

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    // Giảm giá hiệu dụng: ưu tiên số tiền (discount), fallback sang % cho data cũ.
    const effectiveDiscount =
      discount > 0 ? discount : roundMoney((subtotal * discountRatio) / 100);
    return roundMoney(subtotal - effectiveDiscount + shippingFee);
  };

  const calculateDebt = () => {
    if (useCOD) return calculateTotal();

    if (isCreatingFromOrder && existingOrder) {
      const hasExistingInvoices = (existingOrder.invoices || []).some(
        (inv: any) => inv.status !== 5,
      );
      const isFirstInvoice = !hasExistingInvoices;

      if (isFirstInvoice) {
        const currentPaidAmount = Number(existingOrder.paidAmount || 0);
        const totalPaid = currentPaidAmount + paymentAmount;
        const newDebt = calculateTotal() - totalPaid;
        return Math.max(0, newDebt);
      } else {
        const newDebt = calculateTotal() - paymentAmount;
        return Math.max(0, newDebt);
      }
    }

    if (isEditMode && existingOrder) {
      const currentPaidAmount = Number(existingOrder.paidAmount || 0);
      const totalPaid = currentPaidAmount + paymentAmount;
      const newDebt = calculateTotal() - totalPaid;
      return Math.max(0, newDebt);
    }

    return Math.max(0, calculateTotal() - paymentAmount);
  };

  const displayDebt = (() => {
    if (useCOD) return calculateTotal();
    if (isCreatingFromOrder && existingOrder) {
      const hasExistingInvoices = (existingOrder.invoices || []).some(
        (inv: any) => inv.status !== 5,
      );
      if (!hasExistingInvoices) {
        return (
          calculateTotal() -
          (Number(existingOrder.paidAmount || 0) + paymentAmount)
        );
      }
      return calculateTotal() - paymentAmount;
    }
    if (isEditMode && existingOrder) {
      return (
        calculateTotal() -
        (Number(existingOrder.paidAmount || 0) + paymentAmount)
      );
    }
    return calculateTotal() - paymentAmount;
  })();

  /**
   * Chọn phương thức thanh toán (ghi log).
   * Khi chuyển sang "tiền mặt" mà ô số tiền còn trống → tự điền "Khách cần trả".
   * Người dùng vẫn sửa được sang số khác.
   */
  const handlePaymentNoteTypeSelect = (type: "cash" | "transfer") => {
    onPaymentNoteTypeChange(type);
    if (type === "cash" && paymentNoteAmount == null) {
      onPaymentNoteAmountChange(calculateTotal());
    }
  };

  const formatDate = () => {
    const now = new Date();
    return `${now.getDate()}/${
      now.getMonth() + 1
    }/${now.getFullYear()} ${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes(),
    ).padStart(2, "0")}`;
  };

  const handleDeliveryChange = (field: keyof DeliveryInfo, value: any) => {
    onDeliveryInfoChange({
      ...deliveryInfo,
      [field]: value,
    });
  };

  return (
    <div
      className={className ?? "w-[40%] h-full bg-white border-l flex flex-col"}
    >
      <div className="flex-1 flex flex-col overflow-y-auto">
        <div className="pl-2 lg:pl-3 pr-2 lg:pr-3 pt-2 lg:pt-3 pb-1 space-y-1.5 lg:space-y-2 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {canEditSeller ? (
                <SellerDropdown
                  users={usersForFilter}
                  soldById={soldById}
                  currentUserId={user?.id ?? 0}
                  currentUserName={user?.name ?? ""}
                  onChange={onSellerChange}
                />
              ) : (
                <span className="text-sm text-gray-600">{user?.name}</span>
              )}
            </div>
            <div className="text-xs text-gray-600">{formatDate()}</div>
          </div>

          <CustomerSearch
            selectedCustomer={selectedCustomer}
            onSelectCustomer={onSelectCustomer}
            selectedPriceBookId={selectedPriceBookId}
            selectedPriceBookName={selectedPriceBookName}
            onSelectPriceBook={onSelectPriceBook}
            cartItems={cartItems}
          />
        </div>

        {selectedCustomer && (
          <div className="pl-2 lg:pl-3 pr-2 lg:pr-3 pb-2 lg:pb-3 space-y-1.5 lg:space-y-2 flex-1">
            <CustomerDebtLine
              customerId={selectedCustomer.id}
              totalDebt={selectedCustomer.totalDebt}
            />
            {selectedCustomer.addresses &&
              selectedCustomer.addresses.length > 1 && (
                <DeliveryAddressDropdown
                  addresses={selectedCustomer.addresses}
                  selectedAddressId={selectedAddressId}
                  onSelect={(addr) => onSelectAddress?.(addr)}
                />
              )}

            <DeliveryCarrierSelect
              customerId={selectedCustomer.id ?? null}
              branchId={selectedBranch?.id}
              value={deliveryInfo.choice}
              onChange={(choice) =>
                onDeliveryInfoChange({ ...deliveryInfo, choice })
              }
              area={deliveryAreaOf(
                selectedCustomer.addresses,
                selectedAddressId,
                deliveryInfo.locationName
              )}
            />

            <div className="border rounded-xl shadow-sm p-2 lg:p-3 space-y-1.5 lg:space-y-2">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-[14px] h-[14px] lg:w-[16px] lg:h-[16px] text-brand flex-shrink-0" />
                <span className="text-sm lg:text-[16px]">
                  {selectedBranch?.address || ""}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <House className="w-[14px] h-[14px] lg:w-[16px] lg:h-[16px] flex-shrink-0" />
                <span className="text-sm lg:text-[16px]">
                  {deliveryInfo.detailAddress}, {deliveryInfo.locationName},{" "}
                  {deliveryInfo.wardName}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <User className="w-[14px] h-[14px] lg:w-[16px] lg:h-[16px] text-green-500 flex-shrink-0" />
                <span className="text-sm lg:text-[16px]">
                  {deliveryInfo.receiver || ""}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Phone className="w-[14px] h-[14px] lg:w-[16px] lg:h-[16px] text-gray-400 flex-shrink-0" />
                <span className="text-sm lg:text-[16px]">
                  {deliveryInfo.contactNumber || ""}
                </span>
              </div>
            </div>

            <div className="border rounded-xl shadow-sm p-2 lg:p-3">
              <div className="flex items-center gap-1.5 flex-wrap py-1 lg:py-2">
                <span className="text-base flex-shrink-0">📦</span>
                {/* Ô số dạng text (NumericInput → formatNumber/formatNumberInput/parseNumberInput
                    của lib/utils): hiện "332,376", vẫn lưu number. Trọng lượng tự tính / kg có thể lẻ → 2 số lẻ. */}
                <NumericInput
                  value={deliveryInfo.weight || NaN}
                  onValueChange={(n) => handleDeliveryChange("weight", n)}
                  onClear={() => handleDeliveryChange("weight", 0)}
                  maxFractionDigits={2}
                  placeholder="500"
                  className="w-24 text-sm text-center bg-transparent border-b border-gray-200 py-0.5 outline-none"
                />
                <UnitPicker
                  value={deliveryInfo.weightUnit || "g"}
                  options={[
                    { value: "g", label: "gram" },
                    { value: "kg", label: "kg" },
                  ]}
                  onChange={(v) => handleDeliveryChange("weightUnit", v)}
                />
                <NumericInput
                  value={deliveryInfo.length || 10}
                  onValueChange={(n) => handleDeliveryChange("length", n)}
                  maxFractionDigits={2}
                  placeholder="10"
                  className="w-12 text-sm text-center bg-transparent border-b border-gray-200 py-0.5 outline-none"
                />
                <span className="text-gray-400 text-xs">×</span>
                <NumericInput
                  value={deliveryInfo.width || 10}
                  onValueChange={(n) => handleDeliveryChange("width", n)}
                  maxFractionDigits={2}
                  placeholder="10"
                  className="w-12 text-sm text-center bg-transparent border-b border-gray-200 py-0.5 outline-none"
                />
                <span className="text-gray-400 text-xs">×</span>
                <NumericInput
                  value={deliveryInfo.height || 10}
                  onValueChange={(n) => handleDeliveryChange("height", n)}
                  maxFractionDigits={2}
                  placeholder="10"
                  className="w-12 text-sm text-center bg-transparent border-b border-gray-200 py-0.5 outline-none"
                />
                <select className="text-sm hidden lg:block lg:text-sm bg-transparent outline-none">
                  <option>cm</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5 py-1 lg:py-2">
                <span className="text-sm lg:text-sm text-gray-700">
                  Ghi chú cho bưu tá
                </span>
              </div>
              <textarea
                value={deliveryInfo.noteForDriver || ""}
                onChange={(e) =>
                  handleDeliveryChange(
                    "noteForDriver",
                    e.target.value.slice(0, 1000),
                  )
                }
                maxLength={1000}
                placeholder="Nhập ghi chú..."
                className="w-full text-sm lg:text-sm border rounded-xl p-2 outline-none focus:border-brand resize-none"
                rows={3}
              />
            </div>
          </div>
        )}
      </div>

      {/* Unified payment and summary card */}
      <div className="p-2.5 lg:p-3 space-y-2 lg:space-y-2.5 flex-shrink-0 border mr-2 lg:mr-3 ml-2 lg:ml-3 mb-2 lg:mb-3 rounded-xl shadow-sm">
        {/* Summary section */}
        <div className="flex items-center justify-between text-sm lg:text-md">
          <span className="text-gray-600 flex items-center gap-2">
            Tổng tiền hàng
            {/* Tổng SL (đơn vị gốc, gồm quà KM) — chip cùng dòng */}
            <span
              title="Tổng số lượng"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-brand-border bg-brand-soft text-brand-dark text-sm font-semibold">
              <Package className="w-4 h-4" />
              SL {formatDisplayNumber(totalQuantity)}
            </span>
          </span>
          <span className="font-semibold">
            {subtotal.toLocaleString("en-US")}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm lg:text-md gap-2">
          <span className="text-gray-600">Giảm giá</span>
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={discountMode === "amount" ? amountDraft : percentDraft}
              onChange={handleDiscountInputChange}
              placeholder="0"
              className="w-32 lg:w-36 border rounded-lg px-3 py-1 text-right text-sm focus:outline-none focus:ring-1 focus:ring-brand"
            />
            <button
              type="button"
              onClick={handleDiscountModeToggle}
              className="px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-medium min-w-[40px]"
            >
              {discountMode === "amount" ? "₫" : "%"}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between text-sm lg:text-md gap-2">
          <span className="text-gray-600 flex items-center gap-1">
            Phí ship
            <ShippingFeeHistoryTooltip customerId={selectedCustomer?.id} />
          </span>
          <div className="flex items-center gap-1">
            <input
              type="text"
              inputMode="numeric"
              value={shippingFeeDraft}
              onFocus={() => {
                isShippingFeeFocusedRef.current = true;
                if (shippingFeeDraft === "0") setShippingFeeDraft("");
              }}
              onChange={(e) => handleShippingFeeChange(e.target.value)}
              onBlur={handleShippingFeeBlur}
              placeholder="0"
              className={`w-32 lg:w-36 border rounded-lg px-3 py-1 text-right text-sm focus:outline-none focus:ring-1 focus:ring-brand ${shippingFeeDraft === "0" ? "text-gray-400" : "text-gray-900"}`}
            />
            <span className="px-2 py-1 text-xs font-medium min-w-[40px] text-center">
              ₫
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between font-semibold text-base lg:text-md pt-2 border-t">
          <span>Khách cần trả</span>
          <span className="text-brand">
            {calculateTotal().toLocaleString("en-US")}
          </span>
        </div>

        <div className="flex flex-col gap-2 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-sm lg:text-md font-medium">
              Phương thức thanh toán
            </span>
            <div className="flex rounded-lg border overflow-hidden">
              {(
                [
                  ["transfer", "CK"],
                  ["cash", "TM"],
                ] as const
              ).map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handlePaymentNoteTypeSelect(type)}
                  className={`px-3 py-1 text-xs ${paymentNoteType === type ? "bg-brand text-white font-medium" : "bg-white hover:bg-gray-50"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {paymentNoteType === "cash" && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">Số tiền mặt</span>
              <input
                type="text"
                value={
                  paymentNoteAmount == null
                    ? ""
                    : paymentNoteAmount.toLocaleString("en-US")
                }
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, "");
                  onPaymentNoteAmountChange(
                    digits === "" ? null : Number(digits),
                  );
                }}
                placeholder="Nhập số tiền"
                className={`border rounded-lg px-2 py-1 text-right text-sm focus:outline-none focus:ring-2 w-28 ${
                  paymentNoteAmount == null
                    ? "border-red-400 focus:ring-red-400"
                    : "focus:ring-brand"
                }`}
              />
            </div>
          )}
          {paymentNoteType === "cash" && paymentNoteAmount == null && (
            <p className="text-xs text-red-500 text-right">
              Vui lòng nhập số tiền mặt
            </p>
          )}
        </div>

        {canViewPayment && (
          <div className="flex items-center justify-between text-sm lg:text-md">
            <div className="flex items-center gap-1.5 lg:gap-2">
              <span>Khách thanh toán</span>
              {canEditPayment && (
                <button
                  onClick={() => setShowMultiPaymentModal(true)}
                  className="p-1 lg:p-2 hover:bg-gray-100 rounded-lg"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              )}
              {canEditPayment ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={paymentDisplayValue}
                    onChange={handlePaymentInputChange}
                    onBlur={handlePaymentInputBlur}
                    placeholder="Nhập số tiền"
                    className="border rounded-xl px-2 lg:px-3 py-1 lg:py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-brand w-24 lg:w-32"
                  />
                </div>
              ) : null}
            </div>
            <span className="font-semibold">
              {paymentAmount.toLocaleString("en-US")}
            </span>
          </div>
        )}

        {(isEditMode || isCreatingFromOrder) &&
          existingOrder &&
          (() => {
            const hasExistingInvoices = (existingOrder.invoices || []).some(
              (inv: any) => inv.status !== 5,
            );
            const isFirstInvoice = !hasExistingInvoices;

            return (
              isFirstInvoice && (
                <div className="flex items-center justify-between text-sm lg:text-md">
                  <span>Tổng đã thanh toán</span>
                  <span className="font-semibold">
                    {(
                      Number(existingOrder.paidAmount || 0) + paymentAmount
                    ).toLocaleString("en-US")}
                  </span>
                </div>
              )
            );
          })()}

        <div className="flex items-center justify-between text-sm lg:text-md">
          <span>Công nợ</span>
          <span className="font-semibold">
            {displayDebt.toLocaleString("en-US")}
          </span>
        </div>

        {isCreatingFromOrder ? (
          <LoadingButton
            onClick={onPayment}
            loading={isSubmitting}
            disabled={cartItems.length === 0}
            className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed font-semibold text-base"
          >
            THANH TOÁN
          </LoadingButton>
        ) : isEditMode ? (
          <LoadingButton
            onClick={() => {
              onSaveOrder(
                paymentMethods.length > 0 ? paymentMethods : undefined,
              );
            }}
            loading={isSubmitting}
            disabled={cartItems.length === 0}
            className="w-full bg-orange-400 text-white py-2 lg:py-3 rounded-lg hover:bg-orange-500 disabled:bg-gray-300 disabled:cursor-not-allowed font-medium lg:font-semibold text-xs lg:text-base"
          >
            LƯU
          </LoadingButton>
        ) : (
          <LoadingButton
            onClick={() =>
              onCreateOrder(
                paymentMethods.length > 0 ? paymentMethods : undefined,
              )
            }
            loading={isSubmitting}
            disabled={cartItems.length === 0}
            className="w-full bg-brand text-white py-2 lg:py-3 rounded-lg hover:bg-brand-dark disabled:bg-gray-300 disabled:cursor-not-allowed font-medium lg:font-semibold text-xs lg:text-base"
          >
            {documentType === "invoice" ? "Tạo hóa đơn" : "Tạo đơn hàng"}
          </LoadingButton>
        )}
      </div>
      {showMultiPaymentModal && canEditPayment && (
        <MultiPaymentModal
          isOpen={showMultiPaymentModal}
          onClose={() => setShowMultiPaymentModal(false)}
          totalAmount={calculateTotal()}
          onConfirm={handleMultiPaymentConfirm}
        />
      )}
    </div>
  );
}
