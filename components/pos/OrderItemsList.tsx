"use client";

import { useMemo, useState } from "react";
import type { SalesEventStockRow } from "@/lib/types/sales-event";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Gift,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { CartItem } from "@/app/(dashboard)/ban-hang/page";
import { NoteTemplate } from "@/lib/api/note-templates";
import {
  useNoteTemplates,
  useCreateNoteTemplate,
  useUpdateNoteTemplate,
  useDeleteNoteTemplate,
} from "@/lib/hooks/useNoteTemplates";
import { useOrdersPendingSummary } from "@/lib/hooks/useOrders";
import { useConditionSummaryBatch } from "@/lib/hooks/useProducts";
import { useCan } from "@/lib/hooks/useCan";
import { useOrderSuppliersConfirmedSummary } from "@/lib/hooks/useOrderSuppliers";
import { useTransfersInTransitSummary } from "@/lib/hooks/useTransfers";
import { useInventoryByBranch } from "@/lib/hooks/useInventoryByBranch";
import { NoteDropdown } from "./NoteDropdown";
import { ItemConditionSelector } from "./ItemConditionSelector";
import { NoteTemplateModal } from "./NoteTemplateModal";
import { ItemDiscountModal } from "./ItemDiscountModal";
import { ProductPriceHistory } from "./ProductPriceHistory";
import { PriceMismatchNote } from "./PriceMismatchNote";
import { CodeLink } from "../shared/CodeLink";
import { CartPromotionSummary } from "../promotions/CartPromotionSummary";
import type { PriceWarning } from "@/lib/utils/price-warning";
import { useBranchStore } from "@/lib/store/branch";
import {
  formatCurrency,
  formatNumberInput,
  parseNumberInput,
} from "@/lib/utils";
import { ProductInventoryModal } from "./ProductInventoryModal";
import { ProductCodeButton } from "./ProductCodeButton";
import { useIsMobile } from "@/lib/hooks/useIsMobile";
import { ProductInventoryMobileSheet } from "./ProductInventoryMobileSheet";
import { UnitPicker } from "./UnitPicker";
import { ColdCargoBadge, ColdCargoSummary } from "../shared/ColdCargoBadge";
import { MisaMixedWarning } from "../shared/MisaMixedWarning";
import {
  LINE_PRICE_REDUCTION_PERCENT,
  LINE_VAT_OPTIONS,
  LINE_VAT_PLACEHOLDER,
  canChooseLineVat,
  canReduceLinePrice,
  getLineListPrice,
  getLineReducedPrice,
  getLineTotal,
  getLineUnitPrice,
  getLineVatPickerValue,
  toNetUnitPrice,
} from "@/lib/utils/line-vat";
import {
  getItemOnHand as getItemOnHandHelper,
  getPromoStockWarning,
  getStockWarning as getStockWarningHelper,
} from "@/lib/utils/inventory";
import {
  formatDisplayedQuantity,
  getBaseUnitLabel,
  getQuantityStep,
  normalizeQuantityUnit,
  parseQuantityInput,
  sanitizeQuantityInput,
  supportsCartonUnit,
  toBaseQuantity,
  type CartQuantityUnit,
} from "./quantity-utils";

interface CartItemsListProps {
  /** Bán hàng sự kiện: tồn theo phiếu chuyển thay cho tồn chi nhánh */
  salesEventStock?: Map<number, SalesEventStockRow>;
  cartItems: CartItem[];
  onUpdateItem: (rowId: string, updates: Partial<CartItem>) => void;
  onRemoveItem: (rowId: string) => void;
  onDuplicateItem: (item: CartItem) => void;
  orderNote: string;
  onOrderNoteChange: (note: string) => void;
  selectedCustomerId?: number;
  canEditPrice?: boolean;
  canEditDiscount?: boolean;
  // Khóa thêm/sửa/xóa dòng hàng (đơn không còn Phiếu tạm). Ghi chú đơn vẫn sửa được.
  itemsLocked?: boolean;
  canViewInventory?: boolean;
  priceWarnings?: Record<string, PriceWarning | null>;
  documentType?: "order" | "invoice" | "consignment";
  className?: string;
  // ── Khuyến mãi cộng dồn (cấp giỏ) ──
  promoProgress?: import("@/lib/types/promotion").PromotionProgress[];
  cumulativeGiftSelections?: Record<
    number,
    import("@/app/(dashboard)/ban-hang/page").CumulativeGiftSelection[]
  >;
  enabledCumulativePromoIds?: number[];
  disabledCumulativePromoIds?: number[];
  onTogglePromotion?: (
    promotionId: number,
    enabled: boolean,
    matchedProductIds: number[]
  ) => void;
  onSetGiftSelection?: (
    promotionId: number,
    selections: import("@/app/(dashboard)/ban-hang/page").CumulativeGiftSelection[]
  ) => void;
}

export function OrderItemsList({
  cartItems,
  onUpdateItem,
  onRemoveItem,
  onDuplicateItem,
  orderNote,
  onOrderNoteChange,
  selectedCustomerId,
  canEditPrice = true,
  canEditDiscount = true,
  itemsLocked = false,
  canViewInventory = true,
  priceWarnings,
  documentType,
  className,
  promoProgress,
  cumulativeGiftSelections,
  enabledCumulativePromoIds,
  disabledCumulativePromoIds,
  onTogglePromotion,
  onSetGiftSelection,
  salesEventStock,
}: CartItemsListProps) {
  const [quantityDisplays, setQuantityDisplays] = useState<
    Record<string, string>
  >({});
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const { data: noteTemplates = [] } = useNoteTemplates();
  // Quyền này CHỈ dùng để ẩn/hiện nút tạo + icon sửa mẫu ghi chú.
  // Người không có quyền vẫn xem / tìm / chọn ghi chú bình thường.
  const canManageNoteTemplates = useCan("note_templates", "manage");
  const createNoteTemplate = useCreateNoteTemplate();
  const updateNoteTemplate = useUpdateNoteTemplate();
  const deleteNoteTemplate = useDeleteNoteTemplate();
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [selectedItemForDiscount, setSelectedItemForDiscount] =
    useState<CartItem | null>(null);
  const [selectedItemForInventory, setSelectedItemForInventory] =
    useState<CartItem | null>(null);
  const { selectedBranch } = useBranchStore();
  const [showPromoSheet, setShowPromoSheet] = useState(false);

  // Gom id sản phẩm trong giỏ để lấy "KH Đặt" / "Đặt NCC" realtime theo chi nhánh
  // (cùng logic với ProductSearchDropdown).
  const cartProductIds = useMemo(
    () => Array.from(new Set(cartItems.map((it) => it.product.id))),
    [cartItems]
  );
  const { data: pendingSummary } = useOrdersPendingSummary(
    cartProductIds,
    selectedBranch?.id
  );
  const pendingMap = pendingSummary || {};
  const { data: supplierSummary } = useOrderSuppliersConfirmedSummary(
    cartProductIds,
    selectedBranch?.id
  );
  const supplierMap = supplierSummary || {};
  // "Đang đi đường": phiếu chuyển hàng Đang chuyển tới chi nhánh đang chọn
  const { data: inTransitSummary } = useTransfersInTransitSummary(
    cartProductIds,
    selectedBranch?.id,
    { silentForbidden: true }
  );
  const inTransitMap = inTransitSummary || {};

  // Tồn kho realtime theo (productIds, branchId). Refetch khi:
  //  - reload trang (cache reset)
  //  - đổi selectedBranch
  //  - thêm/xóa SP trong giỏ
  // Fallback `getItemOnHand(item)` (snapshot từ product.inventories) khi hook
  // chưa load xong → tránh flash "0" lúc mới mount.
  const { inventoryMap, promoInventoryMap } = useInventoryByBranch(
    cartProductIds,
    selectedBranch?.id
  );
  const { data: conditionSummary = {} } = useConditionSummaryBatch(
    cartProductIds,
    selectedBranch?.id,
    true
  );
  const damagedMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const [productId, totals] of Object.entries(conditionSummary)) {
      map.set(Number(productId), Number(totals.damaged) || 0);
    }
    return map;
  }, [conditionSummary]);
  const nearExpiryMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const [productId, totals] of Object.entries(conditionSummary)) {
      map.set(Number(productId), Number(totals.nearExpiry) || 0);
    }
    return map;
  }, [conditionSummary]);

  const isMobile = useIsMobile();

  const getItemOnHand = (item: CartItem): number | null =>
    getItemOnHandHelper(item, selectedBranch?.id);

  // Bán hàng sự kiện: SL đang bán theo SP (cộng mọi dòng, kể cả quà) so với tồn phiếu
  const eventQtyByProduct = useMemo(() => {
    const map = new Map<number, number>();
    for (const it of cartItems) {
      const pid = Number(it.product?.id);
      if (!pid) continue;
      map.set(pid, (map.get(pid) || 0) + Number(it.quantity || 0));
    }
    return map;
  }, [cartItems]);

  const renderEventStock = (item: CartItem, sizeCls: string) => {
    const remaining = salesEventStock?.get(item.product.id)?.remaining ?? 0;
    const selling = eventQtyByProduct.get(item.product.id) ?? 0;
    const over = selling > remaining;
    return (
      <div
        className={`${sizeCls} ${
          over ? "text-red-600 font-medium" : "italic text-black"
        }`}>
        Tồn phiếu sự kiện: {remaining.toLocaleString("en-US")} | Đang bán:{" "}
        {selling.toLocaleString("en-US")}
        {over ? " — vượt tồn phiếu" : ""}
      </div>
    );
  };

  const getOnHandRealtime = (item: CartItem): number => {
    const live = inventoryMap.get(item.product.id);
    if (live !== undefined) return live;
    return getItemOnHand(item) ?? 0;
  };

  const getPromoInventoryRealtime = (item: CartItem): number => {
    const live = promoInventoryMap.get(item.product.id);
    if (live !== undefined) return live;
    const inventory = item.product.inventories?.find(
      (inv: any) => inv.branchId === selectedBranch?.id
    );
    return Number(inventory?.promoQuantity || 0);
  };

  const promoDemandByProduct = useMemo(() => {
    const demand = new Map<number, number>();
    for (const item of cartItems) {
      if (!item.deductPromoStock) continue;
      const productId = Number(item.product?.id);
      if (!productId) continue;
      demand.set(
        productId,
        (demand.get(productId) || 0) + Number(item.quantity || 0)
      );
    }
    return demand;
  }, [cartItems]);

  const getStockWarning = (item: CartItem): string | null => {
    if (item.deductPromoStock) {
      return getPromoStockWarning(
        promoDemandByProduct.get(Number(item.product?.id)) || 0,
        getPromoInventoryRealtime(item)
      );
    }
    return getStockWarningHelper(item, selectedBranch?.id);
  };

  const getCustomerOrdered = (item: CartItem): number =>
    pendingMap[item.product.id] ?? 0;

  const getSupplierOrdered = (item: CartItem): number =>
    supplierMap[item.product.id] ?? 0;

  const getInTransit = (item: CartItem): number =>
    inTransitMap[item.product.id] ?? 0;

  const getCartItemKey = (item: CartItem): string => item.rowId;

  const getQuantityUnit = (item: CartItem): CartQuantityUnit =>
    normalizeQuantityUnit(
      item.quantityUnit,
      item.product,
      item.conversionValueSnapshot
    );

  const getQuantityDisplay = (item: CartItem): string => {
    return (
      quantityDisplays[getCartItemKey(item)] ??
      formatDisplayedQuantity(
        item.quantity,
        getQuantityUnit(item),
        item.product,
        item.conversionValueSnapshot
      )
    );
  };

  const handleQuantityChange = (item: CartItem, value: string) => {
    const key = getCartItemKey(item);
    const previousValue =
      quantityDisplays[key] ??
      formatDisplayedQuantity(
        item.quantity,
        getQuantityUnit(item),
        item.product,
        item.conversionValueSnapshot
      );
    const displayValue = sanitizeQuantityInput(value, previousValue);
    setQuantityDisplays((prev) => ({ ...prev, [key]: displayValue }));
    const parsed = parseQuantityInput(displayValue);
    if (parsed != null) {
      onUpdateItem(item.rowId, {
        quantity: toBaseQuantity(
          parsed,
          getQuantityUnit(item),
          item.product,
          item.conversionValueSnapshot
        ),
      });
    }
  };

  const handleQuantityBlur = (item: CartItem) => {
    const key = getCartItemKey(item);
    const display = quantityDisplays[key];
    if (display === undefined) return;
    const parsed = parseQuantityInput(display);
    if (parsed != null) {
      onUpdateItem(item.rowId, {
        quantity: toBaseQuantity(
          parsed,
          getQuantityUnit(item),
          item.product,
          item.conversionValueSnapshot
        ),
      });
    }
    setQuantityDisplays((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleQuantityUnitChange = (
    item: CartItem,
    quantityUnit: CartQuantityUnit
  ) => {
    clearQuantityDisplay(item);
    onUpdateItem(item.rowId, { quantityUnit });
  };

  const adjustQuantity = (item: CartItem, direction: -1 | 1) => {
    const step = getQuantityStep(
      getQuantityUnit(item),
      item.product,
      item.conversionValueSnapshot
    );
    onUpdateItem(item.rowId, {
      quantity: Math.max(1, Number(item.quantity || 0) + direction * step),
    });
    clearQuantityDisplay(item);
  };

  const clearQuantityDisplay = (item: CartItem) => {
    const key = getCartItemKey(item);
    setQuantityDisplays((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const getPriceInputValue = (item: CartItem): string => {
    const key = getCartItemKey(item);
    // Đang edit → trả raw digits; không edit → format đẹp.
    // Đơn giá hiển thị đã gồm GTGT dòng (nếu có) → đơn giá × SL = thành tiền.
    return priceInputs[key] ?? formatCurrency(getLineUnitPrice(item));
  };

  const handlePriceChange = (item: CartItem, value: string) => {
    const key = getCartItemKey(item);
    setPriceInputs((prev) => ({ ...prev, [key]: formatNumberInput(value) }));
  };

  const handlePriceBlur = (item: CartItem) => {
    const key = getCartItemKey(item);
    const raw = priceInputs[key];

    setPriceInputs((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });

    if (raw === undefined) return;
    const typed = parseNumberInput(raw); // dùng utils
    if (typed <= 0) return;
    // Giá gõ vào đã gồm GTGT dòng → đổi về giá chưa GTGT trước khi ghi giỏ.
    const newEffective = toNetUnitPrice(item, typed);

    if (newEffective < item.price) {
      onUpdateItem(item.rowId, {
        discount: Math.round((item.price - newEffective) * 100) / 100,
      });
    } else {
      onUpdateItem(item.rowId, { price: newEffective, discount: 0 });
    }
  };

  const handleOpenDiscountModal = (item: CartItem) => {
    setSelectedItemForDiscount(item);
    setShowDiscountModal(true);
  };

  const handleSaveItemDiscount = (discount: number) => {
    if (selectedItemForDiscount) {
      onUpdateItem(selectedItemForDiscount.rowId, { discount });
    }
  };

  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteModalMode, setNoteModalMode] = useState<"create" | "edit">(
    "create"
  );
  const [editingTemplate, setEditingTemplate] = useState<NoteTemplate | null>(
    null
  );

  const handleCreateTemplate = () => {
    if (!canManageNoteTemplates) return;
    setNoteModalMode("create");
    setEditingTemplate(null);
    setShowNoteModal(true);
  };

  const handleEditTemplate = (template: NoteTemplate) => {
    if (!canManageNoteTemplates) return;
    setNoteModalMode("edit");
    setEditingTemplate(template);
    setShowNoteModal(true);
  };

  const handleSaveTemplate = (content: string) => {
    if (!canManageNoteTemplates) return;
    if (noteModalMode === "create") {
      createNoteTemplate.mutate({ content });
    } else if (editingTemplate) {
      updateNoteTemplate.mutate({ id: editingTemplate.id, data: { content } });
    }
  };

  const handleDeleteTemplate = () => {
    if (!canManageNoteTemplates) return;
    if (editingTemplate) {
      deleteNoteTemplate.mutate(editingTemplate.id);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div
        className={`${
          className ?? "w-[60%] bg-white flex flex-col"
        } items-center justify-center`}>
        <div className="text-center text-gray-400">
          <div className="text-5xl mb-3">🛒</div>
          <p className="text-base">Chưa có sản phẩm trong giỏ hàng</p>
          <p className="text-sm mt-1">Tìm kiếm và thêm sản phẩm để bắt đầu</p>
        </div>
      </div>
    );
  }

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

  // Các dòng copy liền nhau của cùng sản phẩm dùng một viền liền.
  // productLineGroupStarts[i] = vị trí (0-based) dòng đầu của khung i trong giỏ → STT dòng.
  const productLineGroups: CartItem[][] = [];
  const productLineGroupStarts: number[] = [];
  cartItems.forEach((item, index) => {
    const currentGroup = productLineGroups[productLineGroups.length - 1];
    if (
      currentGroup &&
      currentGroup[currentGroup.length - 1].product.id === item.product.id
    ) {
      currentGroup.push(item);
    } else {
      productLineGroups.push([item]);
      productLineGroupStarts.push(index);
    }
  });

  return (
    <div className={className ?? "w-[60%] bg-white flex flex-col"}>
      <div className="flex-1 p-3 overflow-y-auto">
        {documentType !== "consignment" && (
          <>
            <ColdCargoSummary items={cartItems} className="mb-3" />
            <MisaMixedWarning
              lines={cartItems.map((item) => item.product)}
              className="mb-3"
            />
          </>
        )}
        {/* disabled → mọi input/button trong dòng hàng bị khóa một lượt */}
        <fieldset disabled={itemsLocked} className="min-w-0 space-y-2">
          {productLineGroups.map((group, groupIndex) => {
            const hasStockWarning = group.some((line) => getStockWarning(line));
            return (
              <div
                key={`${group[0].product.id}_${group[0].rowId}`}
                className={`group/line rounded-lg border border-solid transition-[border-color,box-shadow] hover:border-blue-500 hover:shadow-md hover:ring-1 hover:ring-blue-100 ${
                  hasStockWarning ? "border-red-400" : "border-gray-300"
                }`}>
                {group.map((item, lineIndex) => {
                  const quantityUnit = getQuantityUnit(item);
                  const canUseCartonUnit =
                    !item.isPromoGift &&
                    documentType !== "consignment" &&
                    supportsCartonUnit(item.product);

                  return (
                    <div
                      key={`${item.rowId}_${lineIndex}`}
                      className={`relative py-2 pr-2 pl-10 lg:py-3 lg:pr-3 lg:pl-[52px] ${
                        lineIndex === 0
                          ? "rounded-t-lg"
                          : "border-t border-dashed border-gray-300"
                      } ${
                        lineIndex === group.length - 1 ? "rounded-b-lg" : ""
                      } ${getStockWarning(item) ? "bg-red-50/30" : ""}`}>
                      {/* STT dòng: cột số bên trái (kiểu số dòng Excel), cao bằng cả dòng */}
                      <div
                        className={`absolute inset-y-0 left-0 w-8 lg:w-10 flex items-center justify-center border-r border-gray-200 bg-gray-50 text-sm lg:text-base font-semibold text-gray-700 select-none ${
                          lineIndex === 0 ? "rounded-tl-lg" : ""
                        } ${lineIndex === group.length - 1 ? "rounded-bl-lg" : ""}`}>
                        {productLineGroupStarts[groupIndex] + lineIndex + 1}
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2 flex-wrap mb-0.5 lg:mb-1">
                            <ProductCodeButton
                              productId={item.product.id}
                              code={item.product.code}
                            />
                            <span className="text-sm lg:text-base font-semibold text-gray-900">
                              {item.product.name}
                            </span>
                            {documentType !== "consignment" &&
                              item.product?.cargoType === "COLD" && (
                                <ColdCargoBadge />
                              )}
                            {(() => {
                              const label = getConditionLabel(
                                item.conditionType
                              );
                              if (!label) return null;
                              const lotSuffix =
                                item.conditionType === "near_expiry" &&
                                item.soldExpiryDate
                                  ? ` (NSX ${new Date(
                                      item.soldExpiryDate
                                    ).toLocaleDateString("vi-VN")})`
                                  : "";
                              return (
                                <span
                                  className={`px-1.5 py-0.5 text-xs rounded-full border ${label.className}`}>
                                  {label.text}
                                  {lotSuffix}
                                </span>
                              );
                            })()}
                            {item.isPromoGift && (
                              <span className="flex items-center gap-0.5 px-1.5 py-0.5 text-xs rounded-full border border-pink-300 bg-pink-50 text-pink-700 font-medium">
                                KM
                              </span>
                            )}
                            {/* Dòng X: badge mã KM đang áp (opt-in) → link chi tiết KM */}
                            {!item.isPromoGift &&
                              item.eligiblePromos
                                ?.filter(
                                  (p) =>
                                    (item.promoEnabledIds || []).includes(
                                      p.promotionId
                                    ) && p.code
                                )
                                .map((p) => (
                                  <CodeLink
                                    key={p.promotionId}
                                    entity="promotion"
                                    code={p.code}
                                    label={p.code}
                                    className="px-1.5 py-0.5 text-xs rounded-full border border-pink-300 bg-pink-50 text-pink-700 font-medium hover:bg-pink-100"
                                  />
                                ))}
                          </div>
                          {item.isPromoGift && item.promotionName && (
                            <div className="text-xs text-blue-600 font-medium">
                              🎁 {item.promotionName}
                            </div>
                          )}
                          {/* KM cộng dồn: chọn quà ở dialog phân bổ, KHÔNG dùng dropdown legacy */}
                          {item.isPromoGift &&
                            !item.cumulative &&
                            item.rewardOptions &&
                            item.rewardOptions.length > 1 && (
                              <select
                                className="mt-1 w-full max-w-xs rounded border border-gray-300 px-2 py-1 text-xs"
                                value={item.product?.id || ""}
                                onChange={(e) => {
                                  const opt = item.rewardOptions!.find(
                                    (o) =>
                                      o.productId === Number(e.target.value)
                                  );
                                  if (opt) {
                                    const capped =
                                      opt.remaining != null
                                        ? Math.max(
                                            0,
                                            Math.min(
                                              item.quantity,
                                              Number(opt.remaining)
                                            )
                                          )
                                        : item.quantity;
                                    if (
                                      opt.remaining != null &&
                                      Number(opt.remaining) < item.quantity
                                    ) {
                                      toast.warning(
                                        `Tồn khuyến mãi/còn tặng của ${opt.productName || opt.productId} còn ${opt.remaining}, đang xuất ${item.quantity}. Vẫn cho phép xuất.`
                                      );
                                    }
                                    onUpdateItem(item.rowId, {
                                      product: {
                                        id: opt.productId,
                                        name: opt.productName,
                                        code: opt.productCode || "",
                                        basePrice: 0,
                                      },
                                      quantity: Math.max(1, capped),
                                      requiresChoice: false,
                                    });
                                  }
                                }}>
                                <option value="">-- Chọn quà tặng --</option>
                                {item.rewardOptions.map((o) => (
                                  <option
                                    key={o.productId}
                                    value={o.productId}
                                    disabled={
                                      o.remaining != null && o.remaining <= 0
                                    }>
                                    {o.productName || `SP#${o.productId}`} (tồn{" "}
                                    {o.availableStock}
                                    {o.remaining != null
                                      ? `, còn tặng ${o.remaining}`
                                      : ""}
                                    )
                                  </option>
                                ))}
                              </select>
                            )}

                          {canViewInventory &&
                            (() => {
                              const warning = getStockWarning(item);
                              if (!warning) return null;
                              return (
                                <div className="text-xs text-red-600 font-medium mt-0.5">
                                  ⚠ {warning}
                                </div>
                              );
                            })()}

                          {/* Trigger của NoteDropdown là <div onClick> nên fieldset
                          disabled không chặn được → khi khóa chỉ hiện chữ. */}
                          {itemsLocked ? (
                            item.note ? (
                              <div className="text-xs lg:text-sm text-gray-500 min-h-[18px] lg:min-h-[20px]">
                                {item.note}
                              </div>
                            ) : null
                          ) : (
                            <NoteDropdown
                              value={item.note || ""}
                              onChange={(note) =>
                                onUpdateItem(item.rowId, { note })
                              }
                              templates={noteTemplates}
                              onCreateTemplate={handleCreateTemplate}
                              onEditTemplate={handleEditTemplate}
                              canManageTemplates={canManageNoteTemplates}
                            />
                          )}
                        </div>

                        <div className="flex-shrink-0 flex items-center gap-1">
                          {item.isPromoGift ? null : (
                            <>
                              {/* Chọn loại tồn để bán: [dropdown NSX] [Cận date] [Bục rách].
                          Đặt bên TRÁI icon "!" cho đồng bộ với nút Khuyến Mãi.
                          Ẩn với phiếu ký gửi: nghiệp vụ ký gửi không quản lý
                          loại tồn (BE không lưu conditionType/soldExpiryDate). */}
                              {documentType !== "consignment" && (
                                <ItemConditionSelector
                                  item={item}
                                  damagedAvailable={
                                    damagedMap.get(item.product.id) ?? 0
                                  }
                                  nearExpiryAvailable={
                                    nearExpiryMap.get(item.product.id) ?? 0
                                  }
                                  branchId={selectedBranch?.id}
                                  onUpdateItem={onUpdateItem}
                                />
                              )}
                              {canViewInventory && (
                                <button
                                  onClick={() =>
                                    setSelectedItemForInventory(item)
                                  }
                                  className="p-1 hover:bg-brand-soft rounded transition-colors"
                                  title="Xem tồn kho tất cả chi nhánh">
                                  <AlertCircle className="w-4 h-4 text-brand" />
                                </button>
                              )}
                              {canEditPrice && (
                                <ProductPriceHistory
                                  customerId={selectedCustomerId}
                                  productId={item.product.id}
                                  documentType="invoice"
                                  branchId={selectedBranch?.id}
                                />
                              )}
                              {!itemsLocked && (
                                <button
                                  onClick={() => onDuplicateItem(item)}
                                  className="p-1 hover:bg-green-50 rounded transition-colors"
                                  title="Thêm dòng mới cho sản phẩm này">
                                  <Copy className="w-4 h-4 text-green-600" />
                                </button>
                              )}
                              {/* KM cộng dồn: điều khiển ở khối "Khuyến mãi của đơn hàng"
                          phía trên, KHÔNG hiện nút trên card (tránh 2 lối bật/tắt).
                          Chỉ hiện nút cho KM thường (per-row). */}
                              {item.eligiblePromos &&
                                item.eligiblePromos.some(
                                  (p) => !p.cumulative
                                ) &&
                                (() => {
                                  const regularPromos =
                                    item.eligiblePromos!.filter(
                                      (p) => !p.cumulative
                                    );
                                  const enabled = item.promoEnabledIds || [];
                                  const applied = regularPromos.some((p) =>
                                    enabled.includes(p.promotionId)
                                  );
                                  const colorCls = applied
                                    ? "text-pink-600 group-hover:text-gray-400"
                                    : "text-gray-400 group-hover:text-pink-600";
                                  return (
                                    <button
                                      onClick={() => {
                                        const regIds = regularPromos.map(
                                          (p) => p.promotionId
                                        );
                                        const cur = new Set(
                                          item.promoEnabledIds || []
                                        );
                                        if (applied) {
                                          regIds.forEach((id) =>
                                            cur.delete(id)
                                          );
                                        } else {
                                          regIds.forEach((id) => cur.add(id));
                                        }
                                        onUpdateItem(item.rowId, {
                                          promoEnabledIds: [...cur],
                                        });
                                      }}
                                      className={`group flex items-center gap-1 px-1.5 py-1 rounded transition-colors ${
                                        applied
                                          ? "bg-pink-100 hover:bg-gray-100"
                                          : "bg-gray-100 hover:bg-pink-100"
                                      }`}
                                      title={
                                        applied
                                          ? "Bỏ áp dụng khuyến mãi cho dòng này"
                                          : "Đủ điều kiện khuyến mãi — bấm để tặng quà"
                                      }>
                                      <Gift className={`w-4 h-4 ${colorCls}`} />
                                      <span
                                        className={`text-xs font-medium ${colorCls}`}>
                                        Khuyến Mãi
                                      </span>
                                    </button>
                                  );
                                })()}
                              {item.eligiblePromos
                                ?.filter(
                                  (p) =>
                                    p.cumulative &&
                                    enabledCumulativePromoIds?.includes(
                                      p.promotionId
                                    )
                                )
                                .map((promotion) => {
                                  const applied = (
                                    item.promoEnabledIds || []
                                  ).includes(promotion.promotionId);
                                  const colorCls = applied
                                    ? "text-pink-600 group-hover:text-gray-400"
                                    : "text-gray-400 group-hover:text-pink-600";
                                  return (
                                    <button
                                      key={`cumulative-${promotion.promotionId}`}
                                      onClick={() => {
                                        const enabled = new Set(
                                          item.promoEnabledIds || []
                                        );
                                        const excluded = new Set(
                                          item.promoExcludedIds || []
                                        );
                                        if (applied) {
                                          enabled.delete(promotion.promotionId);
                                          excluded.add(promotion.promotionId);
                                        } else {
                                          enabled.add(promotion.promotionId);
                                          excluded.delete(
                                            promotion.promotionId
                                          );
                                        }
                                        onUpdateItem(item.rowId, {
                                          promoEnabledIds: [...enabled],
                                          promoExcludedIds: [...excluded],
                                        });
                                      }}
                                      className={`group flex items-center gap-1 px-1.5 py-1 rounded transition-colors ${
                                        applied
                                          ? "bg-pink-100 hover:bg-gray-100"
                                          : "bg-gray-100 hover:bg-pink-100"
                                      }`}
                                      title={
                                        applied
                                          ? `Bỏ ${promotion.code} khỏi dòng này`
                                          : `Áp dụng ${promotion.code} cho dòng này`
                                      }>
                                      <Gift className={`w-4 h-4 ${colorCls}`} />
                                      <span
                                        className={`text-xs font-medium ${colorCls}`}>
                                        {promotion.code}
                                      </span>
                                    </button>
                                  );
                                })}
                              {!itemsLocked && (
                                <button
                                  onClick={() => onRemoveItem(item.rowId)}
                                  className="p-1 hover:bg-red-50 rounded transition-colors">
                                  <Trash2 className="w-4 h-4 text-red-500" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {/* ── MOBILE LAYOUT ── lg:hidden ───────────────── */}
                      <div className="lg:hidden mt-1.5 space-y-1.5">
                        {/* Row 1: Quantity controls + Thành tiền */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            {/* Dòng quà KM: SL do hệ thống quản → ẩn +/−, ô readonly */}
                            {item.isPromoGift ? (
                              <input
                                type="text"
                                value={item.quantity}
                                readOnly
                                tabIndex={-1}
                                className="w-9 h-5 text-center border border-gray-200 bg-gray-50 rounded px-1 text-sm text-gray-500 cursor-default"
                              />
                            ) : (
                              <>
                                <button
                                  onClick={() => adjustQuantity(item, -1)}
                                  className="w-6 h-6 shrink-0 rounded-full bg-gray-100 text-gray-700 flex items-center justify-center hover:bg-gray-200 transition-colors">
                                  <Minus className="w-3 h-3" />
                                </button>
                                <input
                                  type="text"
                                  value={getQuantityDisplay(item)}
                                  onChange={(e) =>
                                    handleQuantityChange(item, e.target.value)
                                  }
                                  onBlur={() => handleQuantityBlur(item)}
                                  inputMode="decimal"
                                  className="w-12 h-5 text-center border-0 border-b border-gray-300 rounded-none bg-transparent px-1 text-sm focus:outline-none focus:border-brand focus:ring-0"
                                  min="0.0001"
                                  step="any"
                                />
                                <button
                                  onClick={() => adjustQuantity(item, 1)}
                                  className="w-6 h-6 shrink-0 rounded-full bg-gray-100 text-gray-700 flex items-center justify-center hover:bg-gray-200 transition-colors">
                                  <Plus className="w-3 h-3" />
                                </button>
                                {canUseCartonUnit && (
                                  <UnitPicker
                                    size="quantity"
                                    value={quantityUnit}
                                    options={[
                                      {
                                        value: "base",
                                        label: getBaseUnitLabel(item.product),
                                      },
                                      { value: "carton", label: "Thùng" },
                                    ]}
                                    onChange={(value) =>
                                      handleQuantityUnitChange(
                                        item,
                                        value as CartQuantityUnit
                                      )
                                    }
                                  />
                                )}
                              </>
                            )}
                          </div>
                          <span className="text-sm font-semibold text-gray-900">
                            {formatCurrency(getLineTotal(item))}
                          </span>
                        </div>

                        {/* Dòng tồn theo chi nhánh, hiển thị cho cả hàng mua và quà KM */}
                        {salesEventStock ? (
                          renderEventStock(item, "text-[11px]")
                        ) : canViewInventory && (
                          <div className="text-[11px] italic text-black">
                            Tồn: {getOnHandRealtime(item)} | KH Đặt:{" "}
                            {getCustomerOrdered(item).toLocaleString()} | Đặt
                            NCC: {getSupplierOrdered(item).toLocaleString()} |
                            Đang đi đường:{" "}
                            {getInTransit(item).toLocaleString()} | Tồn KM:{" "}
                            {getPromoInventoryRealtime(item).toLocaleString()}
                          </div>
                        )}

                        {/* Row 2: Đơn giá + Chiết khấu + Giảm giá */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400">
                            Đơn giá:
                          </span>
                          {canEditPrice ? (
                            <input
                              type="text"
                              inputMode="numeric"
                              value={getPriceInputValue(item)}
                              onChange={(e) =>
                                handlePriceChange(item, e.target.value)
                              }
                              onBlur={() => handlePriceBlur(item)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") e.currentTarget.blur();
                              }}
                              className="w-20 h-6 text-right border border-gray-300 rounded px-1 text-xs focus:outline-none focus:ring-2 focus:ring-brand"
                            />
                          ) : (
                            <span className="text-xs text-gray-700">
                              {formatCurrency(getLineUnitPrice(item))}
                            </span>
                          )}
                          {item.discount > 0 && (
                            <span className="text-xs text-red-500">
                              -{item.discount.toLocaleString()}
                            </span>
                          )}
                          {canChooseLineVat(item) && (
                            <>
                              <span className="text-xs text-gray-400">
                                GTGT:
                              </span>
                              <UnitPicker
                                value={getLineVatPickerValue(item)}
                                placeholder={LINE_VAT_PLACEHOLDER}
                                options={LINE_VAT_OPTIONS}
                                onChange={(value) =>
                                  onUpdateItem(item.rowId, {
                                    lineVatRate: Number(value),
                                  })
                                }
                              />
                            </>
                          )}
                          {canEditDiscount && (
                            <button
                              onClick={() => handleOpenDiscountModal(item)}
                              className="ml-auto text-xs text-brand font-medium">
                              Giảm giá
                            </button>
                          )}
                        </div>

                        {/* Giá cũ (đã gồm VAT) → giá trước VAT 8% (÷ 1,08) */}
                        {canReduceLinePrice(item) && getLineListPrice(item) != null && (
                          <div className="text-xs text-gray-500">
                            Giá gốc{" "}
                            <span className="line-through text-gray-400">
                              {formatCurrency(getLineListPrice(item) ?? 0)}
                            </span>{" "}
                            → trước VAT {LINE_PRICE_REDUCTION_PERCENT}%:{" "}
                            {formatCurrency(getLineReducedPrice(item) ?? 0)}
                          </div>
                        )}

                        {/* Cảnh báo lệch giá so với giá bán gần nhất */}
                        <PriceMismatchNote
                          warning={priceWarnings?.[item.rowId]}
                        />
                      </div>

                      {/* ── DESKTOP LAYOUT ── hidden lg:flex ──────────── */}
                      <div className="hidden lg:flex flex-wrap items-center mt-2 gap-y-2">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            {/* Dòng quà KM: SL do hệ thống quản → ẩn +/−, ô readonly */}
                            {item.isPromoGift ? (
                              <input
                                type="text"
                                value={item.quantity}
                                readOnly
                                tabIndex={-1}
                                className="w-14 h-9 text-center border border-gray-200 bg-gray-50 rounded px-2 py-1 text-md text-gray-500 cursor-default"
                              />
                            ) : (
                              <>
                                <button
                                  onClick={() => adjustQuantity(item, -1)}
                                  className="w-8 h-8 shrink-0 rounded-full bg-gray-100 text-gray-700 flex items-center justify-center hover:bg-gray-200 opacity-0 pointer-events-none transition-opacity group-hover/line:pointer-events-auto group-hover/line:opacity-100 group-focus-within/line:pointer-events-auto group-focus-within/line:opacity-100">
                                  <Minus className="w-4 h-4" />
                                </button>
                                <input
                                  type="text"
                                  value={getQuantityDisplay(item)}
                                  onChange={(e) =>
                                    handleQuantityChange(item, e.target.value)
                                  }
                                  onBlur={() => handleQuantityBlur(item)}
                                  inputMode="decimal"
                                  className="w-16 h-9 text-center border-0 border-b border-gray-300 rounded-none bg-transparent px-2 py-1 text-md focus:outline-none focus:border-brand focus:ring-0"
                                  min="0.0001"
                                  step="any"
                                />
                                <button
                                  onClick={() => adjustQuantity(item, 1)}
                                  className="w-8 h-8 shrink-0 rounded-full bg-gray-100 text-gray-700 flex items-center justify-center hover:bg-gray-200 opacity-0 pointer-events-none transition-opacity group-hover/line:pointer-events-auto group-hover/line:opacity-100 group-focus-within/line:pointer-events-auto group-focus-within/line:opacity-100">
                                  <Plus className="w-4 h-4" />
                                </button>
                                {canUseCartonUnit && (
                                  <UnitPicker
                                    size="quantity"
                                    revealOnHover
                                    value={quantityUnit}
                                    options={[
                                      {
                                        value: "base",
                                        label: getBaseUnitLabel(item.product),
                                      },
                                      { value: "carton", label: "Thùng" },
                                    ]}
                                    onChange={(value) =>
                                      handleQuantityUnitChange(
                                        item,
                                        value as CartQuantityUnit
                                      )
                                    }
                                  />
                                )}
                              </>
                            )}
                          </div>

                          {/* Dòng tồn theo chi nhánh, hiển thị cho cả hàng mua và quà KM */}
                          {salesEventStock ? (
                            renderEventStock(item, "text-xs whitespace-nowrap")
                          ) : canViewInventory && (
                            <div className="text-xs italic text-black whitespace-nowrap">
                              Tồn: {getOnHandRealtime(item)} | KH Đặt:{" "}
                              {getCustomerOrdered(item).toLocaleString()} | Đặt
                              NCC: {getSupplierOrdered(item).toLocaleString()} |
                              Đang đi đường:{" "}
                              {getInTransit(item).toLocaleString()} | Tồn KM:{" "}
                              {getPromoInventoryRealtime(item).toLocaleString()}
                            </div>
                          )}
                        </div>

                        <div className="flex items-end gap-3 ml-auto">
                          <div className="flex flex-col items-end min-w-[60px]">
                            <span className="mb-0.5"></span>
                            <button
                              onClick={() => handleOpenDiscountModal(item)}
                              className="text-brand hover:text-brand-dark text-md font-medium">
                              Giảm giá
                            </button>
                          </div>
                          {/* Giá cũ (đã gồm VAT) → giá trước VAT 8% (÷ 1,08) */}
                          {canReduceLinePrice(item) && getLineListPrice(item) != null && (
                            <div className="flex flex-col items-end min-w-[60px]">
                              <span className="text-xs lg:text-sm text-gray-400 mb-0.5">
                                Giá trước VAT {LINE_PRICE_REDUCTION_PERCENT}%
                              </span>
                              <span className="text-md text-gray-700 whitespace-nowrap">
                                <span className="mr-1 text-sm text-gray-400 line-through">
                                  {formatCurrency(getLineListPrice(item) ?? 0)}
                                </span>
                                {formatCurrency(getLineReducedPrice(item) ?? 0)}
                              </span>
                            </div>
                          )}
                          <div className="flex flex-col items-end min-w-[60px]">
                            <span className="text-xs lg:text-sm text-gray-400 mb-0.5">
                              Chiết khấu
                            </span>
                            <span
                              className={`text-md ${canEditDiscount && !itemsLocked ? "cursor-pointer hover:text-brand" : ""} ${item.discount > 0 ? "text-red-500" : "text-gray-400"}`}
                              onClick={
                                canEditDiscount && !itemsLocked
                                  ? () => handleOpenDiscountModal(item)
                                  : undefined
                              }>
                              {item.discount > 0
                                ? `-${item.discount.toLocaleString()}`
                                : "0"}
                            </span>
                          </div>
                          {/* GTGT đứng trước Đơn giá: đơn giá hiển thị đã gồm GTGT */}
                          {canChooseLineVat(item) && (
                            <div className="flex flex-col items-end min-w-[60px]">
                              <span className="text-xs lg:text-sm text-gray-400 mb-0.5">
                                GTGT
                              </span>
                              <UnitPicker
                                value={getLineVatPickerValue(item)}
                                placeholder={LINE_VAT_PLACEHOLDER}
                                options={LINE_VAT_OPTIONS}
                                onChange={(value) =>
                                  onUpdateItem(item.rowId, {
                                    lineVatRate: Number(value),
                                  })
                                }
                              />
                            </div>
                          )}
                          <div className="flex flex-col items-end min-w-[60px]">
                            <span className="text-xs lg:text-sm text-gray-400 mb-0.5">
                              Đơn giá
                            </span>
                            {canEditPrice ? (
                              <input
                                type="text"
                                inputMode="numeric"
                                value={getPriceInputValue(item)}
                                onChange={(e) =>
                                  handlePriceChange(item, e.target.value)
                                }
                                onBlur={() => handlePriceBlur(item)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") e.currentTarget.blur();
                                }}
                                className="w-24 h-6 text-right border border-gray-300 rounded px-2 text-md focus:outline-none focus:ring-2 focus:ring-brand text-gray-700"
                              />
                            ) : (
                              <span className="text-md text-gray-500">
                                {formatCurrency(getLineUnitPrice(item))}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-col items-end min-w-[60px]">
                            <span className="text-xs lg:text-sm text-gray-400 mb-0.5">
                              Thành tiền
                            </span>
                            <span className="text-md font-medium">
                              {formatCurrency(getLineTotal(item))}
                            </span>
                          </div>
                        </div>

                        {/* Cảnh báo lệch giá so với giá bán gần nhất */}
                        {priceWarnings?.[item.rowId] && (
                          <div className="w-full flex justify-end">
                            <PriceMismatchNote
                              warning={priceWarnings[item.rowId]}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </fieldset>
      </div>

      <div className="m-2 lg:m-3 border p-2 lg:p-3 flex-shrink-0 rounded-xl shadow-xl">
        {/* ── Icon khuyến mãi (chỉ hiện khi có KM cộng dồn) ── */}
        {onTogglePromotion &&
          onSetGiftSelection &&
          (() => {
            const cumProgress = (promoProgress || []).filter(
              (p) => p.stackable && (p.matchedProductIds || []).length > 0
            );
            if (cumProgress.length === 0) return null;

            const enabledSet = new Set(enabledCumulativePromoIds || []);
            const disabledSet = new Set(disabledCumulativePromoIds || []);
            const isEnabled = (
              p: import("@/lib/types/promotion").PromotionProgress
            ) =>
              enabledSet.has(p.promotionId) ||
              (!disabledSet.has(p.promotionId) &&
                cartItems.some(
                  (it) =>
                    !it.isPromoGift &&
                    (it.promoEnabledIds || []).includes(p.promotionId)
                ));

            const needActionCount = cumProgress.filter((p) => {
              if (!isEnabled(p) || p.completedTimes <= 0) return false;
              const sels = cumulativeGiftSelections?.[p.promotionId] || [];
              const opts =
                cartItems.find(
                  (it) =>
                    it.isPromoGift &&
                    it.cumulative &&
                    it.promotionId === p.promotionId
                )?.rewardOptions || [];
              const requiresChoice = (opts as any[]).length > 1;
              if (!requiresChoice) return false;
              const allocated = sels.reduce(
                (s, sel) => s + Number(sel.rewardTimes || 0),
                0
              );
              return allocated !== p.completedTimes;
            }).length;

            const enabledCount = cumProgress.filter(isEnabled).length;
            const qualifiedEnabled = cumProgress.filter(
              (p) => isEnabled(p) && p.completedTimes > 0
            ).length;

            let badgeColor = "bg-gray-100 text-gray-500";
            let badgeText = `${enabledCount}/${cumProgress.length} áp dụng`;
            let BadgeIcon = Gift;

            if (needActionCount > 0) {
              badgeColor = "bg-amber-100 text-amber-700";
              badgeText = "Cần chọn quà";
              BadgeIcon = AlertTriangle;
            } else if (qualifiedEnabled > 0) {
              badgeColor = "bg-green-100 text-green-700";
              badgeText = `${qualifiedEnabled} đủ điều kiện`;
              BadgeIcon = Check;
            } else if (enabledCount === cumProgress.length) {
              badgeColor = "bg-blue-100 text-blue-700";
              badgeText = "Đã áp dụng";
              BadgeIcon = Check;
            } else if (enabledCount < cumProgress.length) {
              badgeColor = "bg-amber-100 text-amber-700";
              badgeText = `${cumProgress.length - enabledCount} chưa áp dụng`;
              BadgeIcon = Gift;
            }

            return (
              <button
                type="button"
                onClick={() => setShowPromoSheet(true)}
                className="mb-2 flex w-full items-center gap-2 rounded-lg border border-pink-200 bg-pink-50 px-3 py-1.5 text-left text-sm hover:bg-pink-100 transition-colors">
                <Gift className="h-4 w-4 flex-shrink-0 text-pink-600" />
                <span className="font-medium text-pink-700">Khuyến mãi</span>
                <span
                  className={`ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badgeColor}`}>
                  <BadgeIcon className="h-3 w-3" />
                  {badgeText}
                </span>
              </button>
            );
          })()}
        <textarea
          value={orderNote}
          onChange={(e) => onOrderNoteChange(e.target.value.slice(0, 1000))}
          maxLength={1000}
          placeholder="Nhập ghi chú..."
          className="w-full min-h-[120px] lg:min-h-[180px] border rounded-xl px-3 py-2 text-sm lg:text-sm focus:outline-none focus:ring-2 focus:ring-brand resize-none"
          rows={5}
        />
      </div>

      <NoteTemplateModal
        isOpen={canManageNoteTemplates && showNoteModal}
        onClose={() => setShowNoteModal(false)}
        onSave={handleSaveTemplate}
        onDelete={noteModalMode === "edit" ? handleDeleteTemplate : undefined}
        initialValue={editingTemplate?.content || ""}
        mode={noteModalMode}
      />
      {selectedItemForDiscount && canEditDiscount && (
        <ItemDiscountModal
          isOpen={showDiscountModal}
          onClose={() => setShowDiscountModal(false)}
          item={{
            productName: selectedItemForDiscount.product.name,
            quantity: selectedItemForDiscount.quantity,
            price: selectedItemForDiscount.price,
            discount: selectedItemForDiscount.discount,
          }}
          onSave={handleSaveItemDiscount}
        />
      )}
      {selectedItemForInventory &&
        (isMobile ? (
          <ProductInventoryMobileSheet
            product={selectedItemForInventory.product}
            onClose={() => setSelectedItemForInventory(null)}
          />
        ) : (
          <ProductInventoryModal
            product={selectedItemForInventory.product}
            onClose={() => setSelectedItemForInventory(null)}
          />
        ))}
      {showPromoSheet && onTogglePromotion && onSetGiftSelection && (
        <CartPromotionSummary
          asSheet
          isOpen={showPromoSheet}
          onClose={() => setShowPromoSheet(false)}
          progress={promoProgress || []}
          cartItems={cartItems}
          cumulativeGiftSelections={cumulativeGiftSelections}
          enabledPromotionIds={enabledCumulativePromoIds}
          disabledPromotionIds={disabledCumulativePromoIds}
          onTogglePromotion={onTogglePromotion}
          onSetGiftSelection={onSetGiftSelection}
        />
      )}
    </div>
  );
}
