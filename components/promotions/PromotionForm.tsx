"use client";

import { useState, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Gift, Info, Loader2, Search, TicketPercent, X } from "lucide-react";
import { toast } from "sonner";
import {
  Promotion,
  PromotionType,
  PromotionReward,
  PromotionProductRef,
  CreatePromotionPayload,
  PromoStockMode,
  PROMOTION_TYPE_LABELS,
} from "@/lib/types/promotion";
import {
  useCreatePromotion,
  useUpdatePromotion,
  usePromotion,
} from "@/lib/hooks/usePromotions";
import { useBranches } from "@/lib/hooks/useBranches";
import { useCustomerGroups } from "@/lib/hooks/useCustomerGroups";
import { useSearchCustomers } from "@/lib/hooks/useCustomers";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import { ProductPicker } from "./ProductPicker";
import { MultiProductPicker } from "./MultiProductPicker";
import { DatePickerInput } from "@/components/ui/DatePickerInput";
import { FilterMultiSelect } from "@/components/ui/filters";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { NumericInput } from "@/components/ui/NumericInput";
import { FormSection } from "@/components/products/FormSection";
import { Field, cx, FOCUS_RING } from "@/components/customers/CustomerTabUI";
import { formatCurrency, formatNumber } from "@/lib/utils";

/** Dòng X/Y là bộ lọc nhóm hàng (không chọn SP cụ thể). */
const isFilterRef = (it: PromotionProductRef) => !it.productId;

interface Props {
  promotion?: Promotion | null;
  onClose: () => void;
}

const WEEKDAYS = [
  { value: 2, label: "T2" },
  { value: 3, label: "T3" },
  { value: 4, label: "T4" },
  { value: 5, label: "T5" },
  { value: 6, label: "T6" },
  { value: 7, label: "T7" },
  { value: 1, label: "CN" },
];

// Loại dùng multi-X/Y (chọn nhiều SP + nhóm hàng)
const MULTI_TYPES: PromotionType[] = ["BUY_X_GET_Y", "BUY_X_BUY_Y_PRICE"];
// Loại có danh sách X nhiều dòng (SP / bộ lọc nhóm hàng) → hỗ trợ loại trừ SP
const MULTI_BUY_TYPES: PromotionType[] = [...MULTI_TYPES, "BUY_N_GET_M_SAME"];

/**
 * ISO → "YYYY-MM-DD" theo giờ máy (VN). Không cắt chuỗi ISO: 00:00 giờ VN là
 * 17:00 hôm trước theo UTC, cắt chuỗi làm lệch 7 tiếng và mỗi lần lưu lại lùi thêm.
 */
const isoToLocalDate = (iso?: string | null) => {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};
// CT chạy theo ngày: bắt đầu 00:00 ngày đầu, kết thúc hết 23:59:59 ngày cuối (giờ VN).
const dayStartIso = (d?: string | null) =>
  d ? new Date(`${d}T00:00:00`).toISOString() : null;
const dayEndIso = (d?: string | null) =>
  d ? new Date(`${d}T23:59:59`).toISOString() : null;

// Khung giờ trong ngày: bước 30 phút; giờ "đến" thêm 23:59 (hết ngày).
const HALF_HOURS = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`
);
const timeOptions = (extra: string[], current?: string | null) => {
  const list = [...HALF_HOURS, ...extra];
  // Giá trị cũ lệch bước (vd 10:15) vẫn phải hiện được.
  if (current && !list.includes(current)) list.push(current);
  return list.sort().map((t) => ({ value: t, label: t }));
};
const EXCLUDE_HINT =
  "Cần bỏ bớt SP trong nhóm: thêm nhóm xong, tick SP đó ở mục “Loại trừ” bên dưới.";
// cần buyQuantity
const NEEDS_BUY_QTY: PromotionType[] = [
  "BUY_X_GET_Y",
  "BUY_N_GET_M_SAME",
  "BUY_X_BUY_Y_PRICE",
];
// Loại hỗ trợ chọn tính theo gói/thùng (carton mode)
const UNIT_MODE_TYPES: PromotionType[] = [
  "BUY_X_GET_Y",
  "BUY_N_GET_M_SAME",
  "BUY_X_BUY_Y_PRICE",
];
// Loại sinh quà → chọn nguồn trừ tồn (X+Y / chỉ Y / tồn thường)
const PROMO_STOCK_TYPES: PromotionType[] = [
  "BUY_X_GET_Y",
  "BUY_N_GET_M_SAME",
  "GIFT_BY_INVOICE",
];

// Mô tả ngắn hiện dưới ô "Loại khuyến mãi".
const TYPE_DESCRIPTIONS: Record<PromotionType, string> = {
  INVOICE_DISCOUNT: "Giảm trên tổng tiền hóa đơn khi đạt điều kiện.",
  PRODUCT_DISCOUNT: "Giảm giá cho một sản phẩm cụ thể.",
  BUY_X_GET_Y: "Mua đủ hàng X thì được tặng hàng Y.",
  BUY_N_GET_M_SAME: "Mua đủ N thì được tặng thêm M của chính hàng đã mua.",
  BUY_X_BUY_Y_PRICE: "Mua đủ hàng X thì được mua kèm hàng Y với giá khuyến mãi.",
  GIFT_BY_INVOICE: "Hóa đơn đạt điều kiện thì được tặng quà.",
  CATEGORY_DISCOUNT: "Giảm giá cho mọi sản phẩm thuộc một nhóm hàng.",
};
const TYPE_OPTIONS = Object.entries(PROMOTION_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));
const UNIT_MODE_OPTIONS: { value: "unit" | "carton"; label: string; hint: string }[] = [
  {
    value: "unit",
    label: "Theo gói (đơn lẻ)",
    hint: "Ngưỡng và quà tính theo gói / đơn lẻ.",
  },
  {
    value: "carton",
    label: "Theo thùng (quy đổi)",
    hint: "Tự quy đổi số gói trong giỏ sang thùng theo định lượng đóng gói của từng SP, gộp được nhiều SP khác định lượng.",
  },
];
const DISCOUNT_KIND_OPTIONS: {
  value: PromotionReward["rewardType"];
  label: string;
}[] = [
  { value: "discount_amount", label: "Số tiền (đ)" },
  { value: "discount_percent", label: "Phần trăm (%)" },
];
// Ô nhập chuẩn của form (cao 42px như SearchableSelect variant="form").
const INPUT = cx(
  "h-[42px] w-full rounded-lg border bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 transition-colors",
  FOCUS_RING
);
const DATE_BUTTON =
  "flex h-[42px] w-full items-center justify-between rounded-lg border bg-white px-3 text-left text-sm transition-colors hover:border-gray-400";
const HINT = "mt-1 text-xs text-gray-500";

const PROMO_STOCK_OPTIONS: {
  value: PromoStockMode;
  label: string;
  hint: string;
}[] = [
  {
    value: "all",
    label: "Hàng mua + quà trừ tồn KM",
    hint: "Cả hàng điều kiện (X) và hàng tặng (Y) đều trừ tồn khuyến mãi.",
  },
  {
    value: "gift_only",
    label: "Chỉ quà trừ tồn KM",
    hint: "Hàng tặng (Y) trừ tồn khuyến mãi, hàng mua (X) trừ tồn thường.",
  },
  {
    value: "none",
    label: "Tất cả trừ tồn thường",
    hint: "Không dùng tồn khuyến mãi: cả hàng mua lẫn hàng tặng trừ tồn thường.",
  },
];

export function PromotionForm({ promotion, onClose }: Props) {
  const isEdit = !!promotion;
  const createMut = useCreatePromotion();
  const updateMut = useUpdatePromotion();
  // Khi sửa: fetch chi tiết đầy đủ (findOne include products/customers/users),
  // vì dữ liệu từ danh sách (findAll) không có X/Y, khách hàng, người tạo GD.
  const { data: detail } = usePromotion(promotion?.id);
  const { data: branches } = useBranches();
  const { data: groupsResp } = useCustomerGroups();
  const groups = groupsResp?.data || [];
  const { data: usersList } = useUsersForFilter();
  const [customerSearch, setCustomerSearch] = useState("");
  const { data: customerResp } = useSearchCustomers(customerSearch);
  const customers = customerResp?.data || [];

  const [tab, setTab] = useState<"info" | "scope">("info");

  const [form, setForm] = useState<CreatePromotionPayload>({
    code: "",
    name: "",
    type: "INVOICE_DISCOUNT",
    priority: 0,
    autoApply: false,
    stackable: false,
    promoStockMode: "all",
    forAllBranch: true,
    forAllCustomer: true,
    forAllUser: true,
    minOrderValue: 0,
    minQuantity: 0,
    applyWeekdays: [],
    unitMode: "unit",
    branchIds: [],
    customerIds: [],
    customerGroupIds: [],
    userIds: [],
    rewards: [{ rewardType: "discount_amount", rewardValue: 0 }],
  });

  // labels cho picker
  const [buyLabel, setBuyLabel] = useState<string>("");
  const [rewardLabel, setRewardLabel] = useState<string>("");
  const [buyItemLabels, setBuyItemLabels] = useState<Record<number, string>>({});
  const [rewardItemLabels, setRewardItemLabels] = useState<Record<number, string>>({});
  const [excludeLabels, setExcludeLabels] = useState<Record<number, string>>({});
  const [customerLabels, setCustomerLabels] = useState<Record<number, string>>({});

  useEffect(() => {
    const promotion = detail;
    if (!promotion) return;
    const rw = promotion.rewards?.[0] || { rewardType: "discount_amount" };
    const buyItems: PromotionProductRef[] =
      promotion.products?.filter((p) => p.role === "buy").map((p) => ({
        productId: p.productId ?? undefined,
        categoryName: p.categoryName ?? undefined,
        tradeMarkId: p.tradeMarkId ?? undefined,
        unitName: p.unitName ?? undefined,
      })) || [];
    const rewardItems =
      promotion.products?.filter((p) => p.role === "reward").map((p) => ({
        productId: p.productId ?? undefined,
        categoryName: p.categoryName ?? undefined,
        tradeMarkId: p.tradeMarkId ?? undefined,
        unitName: p.unitName ?? undefined,
        rewardLimit: p.rewardLimit ?? null,
      })) || [];
    const excludeItems =
      promotion.products
        ?.filter((p) => p.role === "exclude")
        .map((p) => ({
          productId: p.productId ?? undefined,
          categoryName: p.categoryName ?? undefined,
          tradeMarkId: p.tradeMarkId ?? undefined,
          unitName: p.unitName ?? undefined,
        })) || [];
    // CT "Mua N tặng M" cũ lưu 1 SP ở buyProductId → hiển thị thành 1 dòng X.
    if (
      promotion.type === "BUY_N_GET_M_SAME" &&
      buyItems.length === 0 &&
      rw.buyProductId
    ) {
      buyItems.push({ productId: rw.buyProductId });
    }

    setForm({
      code: promotion.code,
      name: promotion.name,
      type: promotion.type,
      description: promotion.description || "",
      priority: promotion.priority,
      autoApply: promotion.autoApply,
      stackable: promotion.stackable,
      promoStockMode:
        promotion.promoStockMode ??
        (promotion.deductPromoStock === false ? "gift_only" : "all"),
      startDate: isoToLocalDate(promotion.startDate),
      endDate: isoToLocalDate(promotion.endDate),
      applyTimeFrom: promotion.applyTimeFrom || undefined,
      applyTimeTo: promotion.applyTimeTo || undefined,
      applyWeekdays: promotion.applyWeekdays || [],
      forAllBranch: promotion.forAllBranch,
      forAllCustomer: promotion.forAllCustomer,
      forAllUser: promotion.forAllUser,
      minOrderValue: Number(promotion.minOrderValue),
      minQuantity: Number(promotion.minQuantity),
      unitMode: promotion.unitMode || "unit",
      maxDiscountAmount: promotion.maxDiscountAmount
        ? Number(promotion.maxDiscountAmount)
        : undefined,
      maxRewardQuantity: promotion.maxRewardQuantity
        ? Number(promotion.maxRewardQuantity)
        : undefined,
      usageLimit: promotion.usageLimit ?? undefined,
      branchIds: promotion.branches?.map((b) => b.branchId) || [],
      customerIds: promotion.customers?.map((c) => c.customerId) || [],
      customerGroupIds:
        promotion.customerGroups?.map((g) => g.customerGroupId) || [],
      userIds: promotion.users?.map((u) => u.userId) || [],
      rewards: [
        {
          buyProductId: rw.buyProductId ?? null,
          buyCategoryName: rw.buyCategoryName ?? null,
          buyQuantity: Number(rw.buyQuantity ?? 0),
          rewardType: rw.rewardType,
          rewardProductId: rw.rewardProductId ?? null,
          rewardQuantity: Number(rw.rewardQuantity ?? 0),
          rewardValue: Number(rw.rewardValue ?? 0),
          buyItems: buyItems.length ? buyItems : undefined,
          rewardItems: rewardItems.length ? rewardItems : undefined,
          excludeItems: excludeItems.length ? excludeItems : undefined,
        },
      ],
    });
    setBuyLabel(rw.buyProduct ? `${rw.buyProduct.name} (${rw.buyProduct.code})` : "");
    setRewardLabel(
      rw.rewardProduct ? `${rw.rewardProduct.name} (${rw.rewardProduct.code})` : "",
    );
    // labels cho multi từ products.product
    const bl: Record<number, string> = {};
    const rl: Record<number, string> = {};
    const el: Record<number, string> = {};
    promotion.products?.forEach((p) => {
      if (p.productId && p.product) {
        const lbl = `${p.product.name} (${p.product.code})`;
        if (p.role === "buy") bl[p.productId] = lbl;
        else if (p.role === "exclude") el[p.productId] = lbl;
        else rl[p.productId] = lbl;
      }
    });
    if (rw.buyProduct && !bl[rw.buyProduct.id]) {
      bl[rw.buyProduct.id] = `${rw.buyProduct.name} (${rw.buyProduct.code})`;
    }
    setBuyItemLabels(bl);
    setRewardItemLabels(rl);
    setExcludeLabels(el);
    const cl: Record<number, string> = {};
    promotion.customers?.forEach((c) => {
      cl[c.customerId] = c.customer
        ? `${c.customer.name}${c.customer.phone ? ` - ${c.customer.phone}` : ""}`
        : `KH#${c.customerId}`;
    });
    setCustomerLabels(cl);
  }, [detail]);

  const reward = form.rewards[0];
  const setReward = (patch: Partial<PromotionReward>) =>
    setForm((f) => ({ ...f, rewards: [{ ...f.rewards[0], ...patch }] }));

  const onChangeType = (type: PromotionType) => {
    let rewardType: PromotionReward["rewardType"] = "discount_amount";
    if (type === "BUY_X_GET_Y" || type === "BUY_N_GET_M_SAME" || type === "GIFT_BY_INVOICE")
      rewardType = "gift";
    else if (type === "BUY_X_BUY_Y_PRICE") rewardType = "discounted_buy";
    const supportsUnit = UNIT_MODE_TYPES.includes(type);
    setForm((f) => ({
      ...f,
      type,
      // Reset về "unit" nếu loại mới không hỗ trợ carton.
      unitMode: supportsUnit ? f.unitMode || "unit" : "unit",
      rewards: [
        {
          ...f.rewards[0],
          rewardType,
          buyProductId: null,
          rewardProductId: null,
          buyCategoryName: null,
          buyItems: undefined,
          rewardItems: undefined,
          excludeItems: undefined,
        },
      ],
    }));
    setBuyLabel("");
    setRewardLabel("");
    setBuyItemLabels({});
    setRewardItemLabels({});
    setExcludeLabels({});
  };

  const toggleWeekday = (d: number) =>
    setForm((f) => {
      const set = new Set(f.applyWeekdays || []);
      if (set.has(d)) set.delete(d);
      else set.add(d);
      return { ...f, applyWeekdays: [...set] };
    });

  const toggleId = (key: "branchIds" | "customerGroupIds" | "userIds" | "customerIds", id: number) =>
    setForm((f) => {
      const set = new Set((f[key] as number[]) || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return { ...f, [key]: [...set] };
    });

  const handleSubmit = () => {
    if (!form.code.trim()) return toast.error("Vui lòng nhập mã chương trình");
    if (!form.name.trim()) return toast.error("Vui lòng nhập tên chương trình");
    if (form.startDate && form.endDate && form.endDate < form.startDate)
      return toast.error("Ngày kết thúc phải từ ngày bắt đầu trở đi");
    if (!!form.applyTimeFrom !== !!form.applyTimeTo)
      return toast.error("Khung giờ cần chọn đủ cả giờ bắt đầu và giờ kết thúc");
    if (form.applyTimeFrom && form.applyTimeTo && form.applyTimeFrom >= form.applyTimeTo)
      return toast.error("Khung giờ: giờ bắt đầu phải trước giờ kết thúc");

    const rw = form.rewards[0];
    const hasFilterRef =
      [...(rw.buyItems || []), ...(rw.rewardItems || [])].some(isFilterRef) ||
      (form.type === "CATEGORY_DISCOUNT" && !!rw.buyCategoryName?.trim());
    const payload: CreatePromotionPayload = {
      ...form,
      startDate: dayStartIso(form.startDate),
      endDate: dayEndIso(form.endDate),
      rewards: [
        {
          ...rw,
          // "Mua N tặng M" dùng danh sách X (buyItems), bỏ field đơn cũ.
          ...(form.type === "BUY_N_GET_M_SAME" ? { buyProductId: null } : {}),
          // Loại trừ chỉ có nghĩa khi có nhóm hàng (dòng bộ lọc / giảm giá theo nhóm).
          excludeItems: hasFilterRef ? rw.excludeItems || [] : [],
        },
      ],
    };

    if (isEdit) {
      updateMut.mutate({ id: promotion!.id, data: payload }, { onSuccess: onClose });
    } else {
      createMut.mutate(payload, { onSuccess: onClose });
    }
  };

  const isMulti = MULTI_TYPES.includes(form.type);
  const supportsExclude =
    (MULTI_BUY_TYPES.includes(form.type) &&
      [...(reward.buyItems || []), ...(reward.rewardItems || [])].some(
        isFilterRef
      )) ||
    (form.type === "CATEGORY_DISCOUNT" && !!reward.buyCategoryName?.trim());
  const excludeItems = reward.excludeItems || [];
  const stockMode: PromoStockMode = form.promoStockMode || "all";
  // "Quà theo hóa đơn" không có hàng mua X → chỉ 2 lựa chọn (quà trừ tồn KM / thường).
  const stockOptions =
    form.type === "GIFT_BY_INVOICE"
      ? [
          {
            value: "gift_only" as PromoStockMode,
            label: "Quà trừ tồn KM",
            hint: "Hàng tặng trừ tồn khuyến mãi.",
          },
          PROMO_STOCK_OPTIONS[2],
        ]
      : PROMO_STOCK_OPTIONS;
  const isStockOptionActive = (v: PromoStockMode) =>
    form.type === "GIFT_BY_INVOICE" && v === "gift_only"
      ? stockMode !== "none"
      : stockMode === v;
  const showInvoiceDiscountValue =
    form.type === "INVOICE_DISCOUNT" ||
    form.type === "PRODUCT_DISCOUNT" ||
    form.type === "CATEGORY_DISCOUNT";
  const supportsUnitMode = UNIT_MODE_TYPES.includes(form.type);
  const supportsPromoStock = PROMO_STOCK_TYPES.includes(form.type);
  const isCarton = form.unitMode === "carton";
  const unitLabel = isCarton ? "thùng" : "gói";

  const saving = createMut.isPending || updateMut.isPending;
  const hasProductBlock =
    isMulti ||
    form.type === "PRODUCT_DISCOUNT" ||
    form.type === "CATEGORY_DISCOUNT" ||
    form.type === "BUY_N_GET_M_SAME" ||
    form.type === "GIFT_BY_INVOICE";
  // Số mục đang giới hạn ở tab Phạm vi (hiện trên nhãn tab).
  const restrictedCount = [
    form.forAllBranch === false,
    form.forAllCustomer === false || (form.customerIds?.length || 0) > 0,
    form.forAllUser === false,
  ].filter(Boolean).length;
  const qtyLabels =
    form.type === "BUY_N_GET_M_SAME"
      ? ["Số lượng mua (N)", "Số lượng tặng (M)"]
      : form.type === "BUY_X_BUY_Y_PRICE"
        ? ["Số lượng mua (X)", "Số lượng mua kèm (Y)"]
        : ["Số lượng mua (X)", "Số lượng tặng (Y)"];
  const qtySuffix = supportsUnitMode ? unitLabel : undefined;
  // Đọc lại điều kiện thành 1 câu để người tạo CT tự kiểm.
  const qtySummary = (() => {
    const n = reward.buyQuantity || 0;
    const m = reward.rewardQuantity || 0;
    if (!NEEDS_BUY_QTY.includes(form.type) || !n || !m) return null;
    const u = qtySuffix ? ` ${qtySuffix}` : "";
    const N = `${formatNumber(n)}${u}`;
    const M = `${formatNumber(m)}${u}`;
    if (form.type === "BUY_N_GET_M_SAME")
      return `Cứ mua đủ ${N} → tặng ${M} cùng loại`;
    if (form.type === "BUY_X_BUY_Y_PRICE")
      return `Cứ mua đủ ${N} hàng X → mua kèm ${M} hàng Y giá ${formatCurrency(
        reward.rewardValue || 0
      )} đ`;
    return `Cứ mua đủ ${N} hàng X → tặng ${M} hàng Y`;
  })();
  const groupOptions = groups.map((g: { id: number; name: string }) => ({
    value: String(g.id),
    label: g.name,
  }));
  const userOptions = (usersList || []).map((u: { id: number; name: string }) => ({
    value: String(u.id),
    label: u.name,
  }));

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <div className="flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:m-4 sm:h-[min(90vh,920px)] sm:max-w-4xl sm:rounded-2xl">
        {/* ===== Header ===== */}
        <div className="flex flex-shrink-0 items-start justify-between gap-3 px-4 pb-3 pt-4 sm:px-6 sm:pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <TicketPercent className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-gray-900 sm:text-lg">
                {isEdit
                  ? "Sửa chương trình khuyến mãi"
                  : "Tạo chương trình khuyến mãi"}
              </h2>
              <p className="mt-0.5 truncate text-sm text-gray-500">
                {isEdit
                  ? [form.code, form.name].filter(Boolean).join(" · ")
                  : "Chọn loại khuyến mãi, hàng áp dụng và thời gian chạy"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="-mr-2 rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ===== Tabs ===== */}
        <div className="flex flex-shrink-0 gap-5 border-b px-4 sm:gap-6 sm:px-6">
          {(
            [
              { key: "info", label: "Thông tin" },
              { key: "scope", label: "Phạm vi áp dụng" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cx(
                "relative -mb-px flex items-center gap-1.5 border-b-2 py-2.5 text-sm font-medium transition-colors",
                tab === t.key
                  ? "border-brand text-brand"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              )}>
              {t.label}
              {t.key === "scope" && restrictedCount > 0 && (
                <span className="rounded-full bg-brand-soft px-1.5 text-[11px] font-semibold text-brand">
                  {restrictedCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ===== Nội dung ===== */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-gray-50 p-3 sm:space-y-4 sm:p-5">
          {tab === "info" && (
            <>
              {/* ── Thông tin chung ── */}
              <FormSection title="Thông tin chung" collapsible={false}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                  <Field label="Mã chương trình" required>
                    <input
                      className={cx(
                        INPUT,
                        isEdit && "cursor-not-allowed bg-gray-50 text-gray-500"
                      )}
                      value={form.code}
                      disabled={isEdit}
                      placeholder="VD: LM-12T1"
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                    />
                  </Field>
                  <Field
                    label="Tên chương trình"
                    required
                    className="sm:col-span-2">
                    <input
                      className={INPUT}
                      value={form.name}
                      placeholder="VD: Lermao - Mua 12 thùng tặng 1 thùng"
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </Field>
                  <Field
                    label="Loại khuyến mãi"
                    required
                    className="sm:col-span-2">
                    <SearchableSelect
                      variant="form"
                      options={TYPE_OPTIONS}
                      value={form.type}
                      onChange={(v) => {
                        if (v && v !== form.type) onChangeType(v as PromotionType);
                      }}
                      searchPlaceholder="Tìm loại khuyến mãi..."
                    />
                    <p className={HINT}>{TYPE_DESCRIPTIONS[form.type]}</p>
                  </Field>
                  <Field label="Độ ưu tiên">
                    <NumberField
                      value={form.priority ?? 0}
                      onChange={(v) => setForm({ ...form, priority: v })}
                    />
                    <p className={HINT}>Số lớn hơn được xét trước.</p>
                  </Field>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <SwitchCard
                    on={!!form.autoApply}
                    onChange={(v) => setForm({ ...form, autoApply: v })}
                    title="Tự động áp dụng"
                    description={
                      form.type === "INVOICE_DISCOUNT"
                        ? "Tự áp khi thanh toán. Tắt thì thu ngân phải bật tay."
                        : "Tự áp vào đơn khi đủ điều kiện. Tắt thì chỉ hiện gợi ý."
                    }
                  />
                  {NEEDS_BUY_QTY.includes(form.type) && (
                    <SwitchCard
                      on={!!form.stackable}
                      onChange={(v) => setForm({ ...form, stackable: v })}
                      title="Cho phép cộng dồn"
                      description="Gộp số lượng mọi sản phẩm trong chương trình để tính ngưỡng. Tắt thì từng sản phẩm phải tự đủ."
                    />
                  )}
                </div>
              </FormSection>

              {/* ── Hàng áp dụng & phần thưởng ── */}
              <FormSection
                title={hasProductBlock ? "Hàng áp dụng & phần thưởng" : "Phần thưởng"}
                collapsible={false}>
                {hasProductBlock && (
                  <div className="space-y-5">
                    {isMulti && (
                      <>
                        <MultiProductPicker
                          label="Hàng điều kiện mua (X)"
                          description="Sản phẩm hoặc nhóm hàng; số lượng các dòng được gộp lại."
                          items={reward.buyItems || []}
                          productLabels={buyItemLabels}
                          categoryHint={EXCLUDE_HINT}
                          onChange={(items, labels) => {
                            setReward({ buyItems: items });
                            setBuyItemLabels(labels);
                          }}
                        />
                        <MultiProductPicker
                          label={
                            form.type === "BUY_X_BUY_Y_PRICE"
                              ? "Hàng mua kèm (Y)"
                              : "Hàng tặng (Y)"
                          }
                          description="Sản phẩm hoặc nhóm hàng khách được nhận."
                          items={reward.rewardItems || []}
                          productLabels={rewardItemLabels}
                          showRewardLimit
                          categoryHint={EXCLUDE_HINT}
                          onChange={(items, labels) => {
                            setReward({ rewardItems: items });
                            setRewardItemLabels(labels);
                          }}
                        />
                      </>
                    )}

                    {form.type === "PRODUCT_DISCOUNT" && (
                      <Field label="Sản phẩm áp dụng">
                        <ProductPicker
                          value={reward.buyProductId}
                          productLabel={buyLabel}
                          onChange={(p) => {
                            setReward({ buyProductId: p?.id ?? null });
                            setBuyLabel(p ? `${p.name} (${p.code})` : "");
                          }}
                        />
                      </Field>
                    )}

                    {form.type === "CATEGORY_DISCOUNT" && (
                      <Field label="Tên nhóm hàng">
                        <input
                          className={INPUT}
                          value={reward.buyCategoryName || ""}
                          onChange={(e) =>
                            setReward({ buyCategoryName: e.target.value })
                          }
                          placeholder="VD: Mứt"
                        />
                      </Field>
                    )}

                    {/* Mua N tặng M: nhiều SP / bộ lọc nhóm hàng, quà = SP đã mua */}
                    {form.type === "BUY_N_GET_M_SAME" && (
                      <div className="space-y-2">
                        <MultiProductPicker
                          label="Hàng áp dụng (mua N tặng M)"
                          description="Quà là chính sản phẩm khách đã mua."
                          items={reward.buyItems || []}
                          productLabels={buyItemLabels}
                          categoryHint={EXCLUDE_HINT}
                          onChange={(items, labels) => {
                            setReward({ buyItems: items });
                            setBuyItemLabels(labels);
                          }}
                        />
                        <Note>
                          {form.stackable
                            ? "Đang cộng dồn: gộp số lượng mọi SP trong chương trình. Mỗi suất tặng SP có đơn giá bán thấp nhất trong suất đó, hệ thống tự chọn."
                            : "Không cộng dồn: từng SP phải tự đủ N, tặng chính SP đó. Bật “Cho phép cộng dồn” để khách được trộn nhiều SP."}
                        </Note>
                      </div>
                    )}

                    {/* Loại trừ SP / nhóm hàng khỏi các dòng bộ lọc nhóm hàng */}
                    {supportsExclude && (
                      <MultiProductPicker
                        label="Loại trừ sản phẩm / nhóm hàng"
                        description="Không áp dụng dù khớp điều kiện. Tick từng SP trong nhóm, hoặc loại cả một nhóm (vd “Mẫu thử” để túi mẫu thử 100gr không bị tính là 1 thùng)."
                        items={excludeItems}
                        productLabels={excludeLabels}
                        onChange={(items, labels) => {
                          setReward({ excludeItems: items });
                          setExcludeLabels(labels);
                        }}
                      />
                    )}

                    {form.type === "GIFT_BY_INVOICE" && (
                      <Field label="Sản phẩm tặng">
                        <ProductPicker
                          value={reward.rewardProductId}
                          productLabel={rewardLabel}
                          onChange={(p) => {
                            setReward({ rewardProductId: p?.id ?? null });
                            setRewardLabel(p ? `${p.name} (${p.code})` : "");
                          }}
                        />
                      </Field>
                    )}
                  </div>
                )}

                <div
                  className={cx(
                    "space-y-4",
                    hasProductBlock && "mt-5 border-t border-gray-100 pt-5"
                  )}>
                  {supportsUnitMode && (
                    <Field label="Tính số lượng theo">
                      <OptionCards
                        options={UNIT_MODE_OPTIONS}
                        isActive={(v) => (form.unitMode || "unit") === v}
                        onSelect={(v) => setForm({ ...form, unitMode: v })}
                      />
                    </Field>
                  )}

                  {NEEDS_BUY_QTY.includes(form.type) && (
                    <div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                        <Field label={qtyLabels[0]}>
                          <NumberField
                            value={reward.buyQuantity || 0}
                            onChange={(v) => setReward({ buyQuantity: v })}
                            suffix={qtySuffix}
                          />
                        </Field>
                        <Field label={qtyLabels[1]}>
                          <NumberField
                            value={reward.rewardQuantity || 0}
                            onChange={(v) => setReward({ rewardQuantity: v })}
                            suffix={qtySuffix}
                          />
                        </Field>
                      </div>
                      {form.type === "BUY_X_BUY_Y_PRICE" && (
                        <Field label="Giá khuyến mãi mua kèm" className="mt-3 sm:mt-4">
                          <NumberField
                            value={reward.rewardValue || 0}
                            onChange={(v) => setReward({ rewardValue: v })}
                            suffix="đ"
                          />
                        </Field>
                      )}
                      {qtySummary && (
                        <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand-dark">
                          <Gift className="h-4 w-4 shrink-0" />
                          {qtySummary}
                        </div>
                      )}
                    </div>
                  )}

                  {form.type === "GIFT_BY_INVOICE" && (
                    <Field label="Số lượng quà tặng" className="sm:w-1/2 sm:pr-2">
                      <NumberField
                        value={reward.rewardQuantity || 0}
                        onChange={(v) => setReward({ rewardQuantity: v })}
                      />
                    </Field>
                  )}

                  {showInvoiceDiscountValue && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                      <Field label="Kiểu giảm">
                        <Segmented
                          options={DISCOUNT_KIND_OPTIONS}
                          value={reward.rewardType}
                          onChange={(v) => setReward({ rewardType: v })}
                        />
                      </Field>
                      <Field label="Giá trị giảm">
                        <NumberField
                          value={reward.rewardValue || 0}
                          onChange={(v) => setReward({ rewardValue: v })}
                          suffix={reward.rewardType === "discount_percent" ? "%" : "đ"}
                        />
                      </Field>
                    </div>
                  )}

                  {supportsPromoStock && (
                    <Field label="Nguồn trừ tồn kho">
                      <OptionCards
                        options={stockOptions}
                        isActive={isStockOptionActive}
                        onSelect={(v) => setForm({ ...form, promoStockMode: v })}
                        cols={stockOptions.length}
                      />
                      <p className={HINT}>
                        Hàng bục rách và cận date vẫn trừ đúng loại tồn của chúng.
                      </p>
                    </Field>
                  )}
                </div>
              </FormSection>

              {/* ── Thời gian áp dụng ── */}
              <FormSection title="Thời gian áp dụng" collapsible={false}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                  <Field label="Ngày bắt đầu">
                    <DatePickerInput
                      value={form.startDate || ""}
                      onChange={(v) => setForm({ ...form, startDate: v || undefined })}
                      maxDate={form.endDate || undefined}
                      placeholder="Chọn ngày"
                      className={DATE_BUTTON}
                    />
                  </Field>
                  <Field label="Ngày kết thúc">
                    <DatePickerInput
                      value={form.endDate || ""}
                      onChange={(v) => setForm({ ...form, endDate: v || undefined })}
                      minDate={form.startDate || undefined}
                      placeholder="Chọn ngày"
                      className={DATE_BUTTON}
                    />
                  </Field>
                </div>
                <p className={HINT}>
                  Chạy từ 00:00 ngày bắt đầu đến hết 23:59 ngày kết thúc. Để trống
                  = không giới hạn.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                  <Field label="Khung giờ từ">
                    <SearchableSelect
                      variant="form"
                      clearable
                      options={timeOptions([], form.applyTimeFrom)}
                      value={form.applyTimeFrom || ""}
                      onChange={(v) =>
                        setForm({ ...form, applyTimeFrom: v || undefined })
                      }
                      placeholder="Cả ngày"
                      searchPlaceholder="Gõ giờ, vd 14"
                    />
                  </Field>
                  <Field label="Khung giờ đến">
                    <SearchableSelect
                      variant="form"
                      clearable
                      options={timeOptions(["23:59"], form.applyTimeTo)}
                      value={form.applyTimeTo || ""}
                      onChange={(v) =>
                        setForm({ ...form, applyTimeTo: v || undefined })
                      }
                      placeholder="Cả ngày"
                      searchPlaceholder="Gõ giờ, vd 22"
                    />
                  </Field>
                </div>
                <div className="mt-4">
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Ngày trong tuần
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((w) => {
                      const on = !!form.applyWeekdays?.includes(w.value);
                      return (
                        <button
                          key={w.value}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleWeekday(w.value)}
                          className={cx(
                            "h-9 min-w-[44px] rounded-lg border px-3 text-sm font-medium transition-colors",
                            on
                              ? "border-brand bg-brand-soft text-brand"
                              : "bg-white text-gray-600 hover:bg-gray-50"
                          )}>
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className={HINT}>Không chọn ngày nào = chạy mọi ngày.</p>
                </div>
              </FormSection>

              {/* ── Điều kiện & giới hạn ── */}
              <FormSection title="Điều kiện & giới hạn" collapsible={false}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                  <Field label="Tổng tiền tối thiểu">
                    <NumberField
                      value={form.minOrderValue ?? 0}
                      onChange={(v) => setForm({ ...form, minOrderValue: v })}
                      suffix="đ"
                    />
                  </Field>
                  <Field label="Số lượng tối thiểu">
                    <NumberField
                      value={form.minQuantity ?? 0}
                      onChange={(v) => setForm({ ...form, minQuantity: v })}
                    />
                  </Field>
                  <Field label="Trần số tiền giảm">
                    <NumberField
                      value={form.maxDiscountAmount ?? NaN}
                      onChange={(v) => setForm({ ...form, maxDiscountAmount: v })}
                      onClear={() =>
                        setForm({ ...form, maxDiscountAmount: undefined })
                      }
                      placeholder="Không giới hạn"
                      suffix="đ"
                    />
                  </Field>
                  <Field label="Trần tổng quà cả chương trình">
                    <NumberField
                      value={form.maxRewardQuantity ?? NaN}
                      onChange={(v) => setForm({ ...form, maxRewardQuantity: v })}
                      onClear={() =>
                        setForm({ ...form, maxRewardQuantity: undefined })
                      }
                      placeholder="Không giới hạn"
                    />
                    <p className={HINT}>
                      Tổng SL quà tối đa cộng dồn cả chương trình. Trần riêng từng
                      SP đặt ở ô “Trần SL” của hàng tặng.
                    </p>
                  </Field>
                </div>
              </FormSection>
            </>
          )}

          {tab === "scope" && (
            <>
              {/* ── Chi nhánh ── */}
              <FormSection title="Chi nhánh" collapsible={false}>
                <RadioGroup
                  allOn={form.forAllBranch !== false}
                  onChange={(all) => setForm({ ...form, forAllBranch: all })}
                  allLabel="Toàn hệ thống"
                  someLabel="Chi nhánh cụ thể"
                />
                {form.forAllBranch === false && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(branches || []).map((b: any) => {
                      const on = !!form.branchIds?.includes(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleId("branchIds", b.id)}
                          className={cx(
                            "h-9 rounded-lg border px-3 text-sm font-medium transition-colors",
                            on
                              ? "border-brand bg-brand-soft text-brand"
                              : "bg-white text-gray-600 hover:bg-gray-50"
                          )}>
                          {b.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </FormSection>

              {/* ── Nhóm khách hàng ── */}
              <FormSection title="Nhóm khách hàng" collapsible={false}>
                <RadioGroup
                  allOn={form.forAllCustomer !== false}
                  onChange={(all) => setForm({ ...form, forAllCustomer: all })}
                  allLabel="Tất cả"
                  someLabel="Nhóm khách hàng cụ thể"
                />
                {form.forAllCustomer === false && (
                  <div className="mt-3">
                    <FilterMultiSelect
                      size="form"
                      options={groupOptions}
                      values={(form.customerGroupIds || []).map(String)}
                      onChange={(vals) =>
                        setForm({ ...form, customerGroupIds: vals.map(Number) })
                      }
                      placeholder="Chọn nhóm khách hàng"
                      searchPlaceholder="Tìm nhóm khách hàng..."
                      multiLabel={(n) => `Đã chọn ${n} nhóm`}
                    />
                    <SelectedChips
                      items={(form.customerGroupIds || []).map((id) => ({
                        id,
                        label:
                          groupOptions.find((o) => o.value === String(id))?.label ||
                          `Nhóm #${id}`,
                      }))}
                      onRemove={(id) => toggleId("customerGroupIds", id)}
                    />
                  </div>
                )}
              </FormSection>

              {/* ── Khách hàng cụ thể ── */}
              <FormSection
                title="Khách hàng cụ thể"
                description="Để trống nếu áp dụng cho mọi khách hàng (hoặc theo nhóm ở trên)."
                collapsible={false}>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    className={cx(INPUT, "pl-9")}
                    placeholder="Tìm khách hàng theo tên / SĐT..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                </div>
                {customerSearch && customers.length > 0 && (
                  <div className="mt-1 max-h-48 overflow-auto rounded-lg border border-gray-200 bg-white shadow-sm">
                    {customers.map((c: any) => (
                      <button
                        key={c.id}
                        type="button"
                        className="flex w-full items-center justify-between gap-2 border-b border-gray-50 px-3 py-2 text-left text-sm last:border-b-0 hover:bg-gray-50"
                        onClick={() => {
                          if (!form.customerIds?.includes(c.id)) {
                            toggleId("customerIds", c.id);
                            setCustomerLabels((prev) => ({
                              ...prev,
                              [c.id]: `${c.name}${c.phone ? ` - ${c.phone}` : ""}`,
                            }));
                          }
                          setCustomerSearch("");
                        }}>
                        <span className="truncate font-medium text-gray-800">
                          {c.name}
                        </span>
                        {c.phone && (
                          <span className="shrink-0 text-xs text-gray-500">
                            {c.phone}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                <SelectedChips
                  items={(form.customerIds || []).map((id) => ({
                    id,
                    label: customerLabels[id] || `KH#${id}`,
                  }))}
                  onRemove={(id) => toggleId("customerIds", id)}
                />
              </FormSection>

              {/* ── Người tạo giao dịch ── */}
              <FormSection title="Người tạo giao dịch" collapsible={false}>
                <RadioGroup
                  allOn={form.forAllUser !== false}
                  onChange={(all) => setForm({ ...form, forAllUser: all })}
                  allLabel="Tất cả"
                  someLabel="Người tạo giao dịch cụ thể"
                />
                {form.forAllUser === false && (
                  <div className="mt-3">
                    <FilterMultiSelect
                      size="form"
                      options={userOptions}
                      values={(form.userIds || []).map(String)}
                      onChange={(vals) =>
                        setForm({ ...form, userIds: vals.map(Number) })
                      }
                      placeholder="Chọn người tạo giao dịch"
                      searchPlaceholder="Tìm nhân viên..."
                      multiLabel={(n) => `Đã chọn ${n} người`}
                    />
                    <SelectedChips
                      items={(form.userIds || []).map((id) => ({
                        id,
                        label:
                          userOptions.find((o) => o.value === String(id))?.label ||
                          `NV #${id}`,
                      }))}
                      onRemove={(id) => toggleId("userIds", id)}
                    />
                  </div>
                )}
              </FormSection>

              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>Lưu ý:</strong> Chỉ thêm chương trình khuyến mãi cho chi
                  nhánh được phân quyền.
                </span>
              </div>
            </>
          )}
        </div>

        {/* ===== Footer ===== */}
        <div className="flex flex-shrink-0 items-center justify-between gap-2 border-t bg-white px-4 py-3 sm:px-6">
          <span className="hidden text-xs text-gray-500 sm:inline">
            <span className="text-red-500">*</span> Trường bắt buộc
          </span>
          <div className="flex flex-1 justify-end gap-2 sm:flex-none">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50">
              Bỏ qua
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "Lưu thay đổi" : "Tạo chương trình"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ───────────────────────── Thành phần hiển thị của form ─────────────────────────

/** Ô số (định dạng 1,000) + đơn vị bên phải; có onClear thì xóa trắng = "không giới hạn". */
function NumberField({
  value,
  onChange,
  onClear,
  suffix,
  placeholder,
}: {
  value: number;
  onChange: (v: number) => void;
  onClear?: () => void;
  suffix?: string;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <NumericInput
        value={value}
        onValueChange={onChange}
        onClear={onClear}
        placeholder={placeholder}
        className={cx(INPUT, suffix && "pr-14")}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-gray-400">
          {suffix}
        </span>
      )}
    </div>
  );
}

/** Thẻ bật/tắt: tiêu đề + mô tả + công tắc. */
function SwitchCard({
  on,
  onChange,
  title,
  description,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cx(
        "flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
        on ? "border-brand bg-brand-soft" : "bg-white hover:bg-gray-50"
      )}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-gray-900">{title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-gray-500">
          {description}
        </span>
      </span>
      <span
        className={cx(
          "relative mt-0.5 block h-[22px] w-10 shrink-0 rounded-full transition-colors",
          on ? "bg-brand" : "bg-gray-300"
        )}>
        <span
          className={cx(
            "absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-[left]",
            on ? "left-5" : "left-0.5"
          )}
        />
      </span>
    </button>
  );
}

/** Chọn 1 trong vài phương án, mỗi phương án là 1 thẻ có giải thích ngay bên dưới. */
function OptionCards<T extends string>({
  options,
  isActive,
  onSelect,
  cols = 2,
}: {
  options: { value: T; label: string; hint?: string }[];
  isActive: (v: T) => boolean;
  onSelect: (v: T) => void;
  cols?: number;
}) {
  return (
    <div
      className={cx(
        "grid grid-cols-1 gap-2",
        cols >= 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"
      )}>
      {options.map((o) => {
        const active = isActive(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(o.value)}
            className={cx(
              "flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
              active
                ? "border-brand bg-brand-soft shadow-[0_0_0_1px_var(--dt-color-primary)]"
                : "bg-white hover:border-brand-border-strong hover:bg-gray-50"
            )}>
            <span
              className={cx(
                "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                active ? "border-brand" : "border-gray-300"
              )}>
              {active && <span className="h-2 w-2 rounded-full bg-brand" />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-tight text-gray-900">
                {o.label}
              </span>
              {o.hint && (
                <span className="mt-1 block text-xs leading-snug text-gray-500">
                  {o.hint}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Nút chuyển 2–3 lựa chọn ngắn, cao bằng ô nhập. */
function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex h-[42px] w-full rounded-lg border bg-gray-50 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "flex-1 rounded-md text-sm font-medium transition-colors",
            value === o.value
              ? "bg-white text-brand shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          )}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** "Tất cả" / "Cụ thể" cho từng mục phạm vi. */
function RadioGroup({
  allOn,
  onChange,
  allLabel,
  someLabel,
}: {
  allOn: boolean;
  onChange: (all: boolean) => void;
  allLabel: string;
  someLabel: string;
}) {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-1">
      <RadioRow checked={allOn} onClick={() => onChange(true)} label={allLabel} />
      <RadioRow checked={!allOn} onClick={() => onChange(false)} label={someLabel} />
    </div>
  );
}

function RadioRow({
  checked,
  onClick,
  label,
}: {
  checked: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onClick}
      className="flex items-center gap-2.5 py-1.5 text-left">
      <span
        className={cx(
          "flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 transition-colors",
          checked ? "border-brand" : "border-gray-300"
        )}>
        {checked && <span className="h-2 w-2 rounded-full bg-brand" />}
      </span>
      <span className={cx("text-sm", checked ? "text-gray-900" : "text-gray-600")}>
        {label}
      </span>
    </button>
  );
}

/** Danh sách đã chọn dạng thẻ, bấm × để bỏ. */
function SelectedChips({
  items,
  onRemove,
}: {
  items: { id: number; label: string }[];
  onRemove: (id: number) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {items.map((it) => (
        <span
          key={it.id}
          className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white py-1 pl-2.5 pr-1.5 text-xs text-gray-700">
          {it.label}
          <button
            type="button"
            onClick={() => onRemove(it.id)}
            aria-label={`Bỏ ${it.label}`}
            className="rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-red-500">
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
    </div>
  );
}

/** Ghi chú nhỏ có biểu tượng, dùng cho giải thích cách hệ thống tính. */
function Note({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs leading-snug text-gray-600">
      <Info className="mt-px h-3.5 w-3.5 shrink-0 text-gray-400" />
      <span>{children}</span>
    </div>
  );
}
