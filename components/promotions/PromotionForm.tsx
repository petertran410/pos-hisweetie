"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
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
      startDate: promotion.startDate ? promotion.startDate.slice(0, 16) : undefined,
      endDate: promotion.endDate ? promotion.endDate.slice(0, 16) : undefined,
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

    const rw = form.rewards[0];
    const hasFilterRef =
      [...(rw.buyItems || []), ...(rw.rewardItems || [])].some(isFilterRef) ||
      (form.type === "CATEGORY_DISCOUNT" && !!rw.buyCategoryName?.trim());
    const payload: CreatePromotionPayload = {
      ...form,
      startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
      endDate: form.endDate ? new Date(form.endDate).toISOString() : null,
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
  const activeStockHint = stockOptions.find((o) => isStockOptionActive(o.value))?.hint;
  const showInvoiceDiscountValue =
    form.type === "INVOICE_DISCOUNT" ||
    form.type === "PRODUCT_DISCOUNT" ||
    form.type === "CATEGORY_DISCOUNT";
  const supportsUnitMode = UNIT_MODE_TYPES.includes(form.type);
  const supportsPromoStock = PROMO_STOCK_TYPES.includes(form.type);
  const isCarton = form.unitMode === "carton";
  const unitLabel = isCarton ? "thùng" : "gói";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/40 p-4">
      <div className="my-4 w-full max-w-3xl rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="text-lg font-semibold">
            {isEdit ? "Sửa chương trình khuyến mãi" : "Tạo chương trình khuyến mãi"}
          </h2>
          <button onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-6 border-b px-5">
          <button
            onClick={() => setTab("info")}
            className={`py-3 text-sm font-medium ${
              tab === "info"
                ? "border-b-2 border-brand text-brand"
                : "text-gray-500"
            }`}
          >
            Thông tin
          </button>
          <button
            onClick={() => setTab("scope")}
            className={`py-3 text-sm font-medium ${
              tab === "scope"
                ? "border-b-2 border-brand text-brand"
                : "text-gray-500"
            }`}
          >
            Phạm vi áp dụng
          </button>
        </div>

        <div className="space-y-6 px-5 py-4">
          {tab === "info" && (
            <>
              {/* Thông tin chung */}
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-700">Thông tin chung</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500">Mã chương trình *</label>
                    <input
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.code}
                      disabled={isEdit}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Tên chương trình *</label>
                    <input
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500">Loại khuyến mãi *</label>
                    <select
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.type}
                      onChange={(e) => onChangeType(e.target.value as PromotionType)}
                    >
                      {Object.entries(PROMOTION_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Độ ưu tiên</label>
                    <input
                      type="number"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.priority}
                      onChange={(e) =>
                        setForm({ ...form, priority: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.autoApply}
                      onChange={(e) =>
                        setForm({ ...form, autoApply: e.target.checked })
                      }
                    />
                    {form.type === "INVOICE_DISCOUNT"
                      ? "Tự động áp dụng khi thanh toán (bỏ tick = thu ngân phải bật tay)"
                      : "Tự động áp dụng (bỏ tick = chỉ gợi ý)"}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.stackable}
                      onChange={(e) =>
                        setForm({ ...form, stackable: e.target.checked })
                      }
                    />
                    Cho phép cộng dồn
                  </label>
                </div>
                {supportsPromoStock && (
                  <div className="rounded-md bg-gray-50 p-3">
                    <label className="text-xs font-medium text-gray-700">
                      Nguồn trừ tồn kho
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {stockOptions.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          onClick={() =>
                            setForm({ ...form, promoStockMode: o.value })
                          }
                          className={`rounded px-3 py-1.5 text-sm ${
                            isStockOptionActive(o.value)
                              ? "bg-brand text-white"
                              : "bg-white text-gray-700 border border-gray-300"
                          }`}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11px] text-gray-500">
                      {activeStockHint} Hàng bục rách và cận date vẫn trừ đúng
                      loại tồn của chúng.
                    </p>
                  </div>
                )}
              </section>

              {/* Phần thưởng */}
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-700">Phần thưởng</h3>

                {/* Multi X/Y */}
                {isMulti && (
                  <>
                    <MultiProductPicker
                      label="Sản phẩm / nhóm hàng điều kiện mua (X) — gộp tổng số lượng"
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
                          ? "Sản phẩm / nhóm hàng mua kèm (Y)"
                          : "Sản phẩm / nhóm hàng tặng (Y)"
                      }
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

                {/* Single buy product (PRODUCT_DISCOUNT) */}
                {form.type === "PRODUCT_DISCOUNT" && (
                  <div>
                    <label className="text-xs text-gray-500">Sản phẩm áp dụng</label>
                    <ProductPicker
                      value={reward.buyProductId}
                      productLabel={buyLabel}
                      onChange={(p) => {
                        setReward({ buyProductId: p?.id ?? null });
                        setBuyLabel(p ? `${p.name} (${p.code})` : "");
                      }}
                    />
                  </div>
                )}

                {form.type === "CATEGORY_DISCOUNT" && (
                  <div>
                    <label className="text-xs text-gray-500">Tên nhóm hàng</label>
                    <input
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={reward.buyCategoryName || ""}
                      onChange={(e) => setReward({ buyCategoryName: e.target.value })}
                      placeholder="VD: Mứt"
                    />
                  </div>
                )}

                {/* BUY_N_GET_M_SAME: nhiều SP / bộ lọc nhóm hàng, quà = SP đã mua */}
                {form.type === "BUY_N_GET_M_SAME" && (
                  <div className="space-y-1.5">
                    <MultiProductPicker
                      label="Sản phẩm / nhóm hàng áp dụng (mua N tặng M)"
                      items={reward.buyItems || []}
                      productLabels={buyItemLabels}
                      categoryHint={EXCLUDE_HINT}
                      onChange={(items, labels) => {
                        setReward({ buyItems: items });
                        setBuyItemLabels(labels);
                      }}
                    />
                    <p className="text-[11px] text-gray-500">
                      {form.stackable
                        ? "Cộng dồn: gộp số lượng mọi SP trong chương trình. Mỗi suất tặng SP có đơn giá bán trên đơn thấp nhất trong suất đó, hệ thống tự chọn."
                        : "Không cộng dồn: từng SP phải tự đủ N, tặng chính SP đó. Bật \"Cho phép cộng dồn\" để khách được trộn nhiều SP."}
                    </p>
                  </div>
                )}

                {/* Loại trừ SP / nhóm hàng khỏi các dòng bộ lọc nhóm hàng */}
                {supportsExclude && (
                  <div className="space-y-1.5">
                    <MultiProductPicker
                      label="Loại trừ sản phẩm / nhóm hàng (không áp dụng dù khớp điều kiện)"
                      items={excludeItems}
                      productLabels={excludeLabels}
                      onChange={(items, labels) => {
                        setReward({ excludeItems: items });
                        setExcludeLabels(labels);
                      }}
                    />
                    <p className="text-[11px] text-gray-500">
                      Tick từng SP trong nhóm không muốn áp dụng (tab Sản phẩm), hoặc loại cả một nhóm (vd nhóm &quot;Mẫu thử&quot; để túi mẫu thử 100gr không bị tính là 1 thùng).
                    </p>
                  </div>
                )}

                {/* GIFT_BY_INVOICE: 1 sản phẩm tặng */}
                {form.type === "GIFT_BY_INVOICE" && (
                  <div>
                    <label className="text-xs text-gray-500">Sản phẩm tặng</label>
                    <ProductPicker
                      value={reward.rewardProductId}
                      productLabel={rewardLabel}
                      onChange={(p) => {
                        setReward({ rewardProductId: p?.id ?? null });
                        setRewardLabel(p ? `${p.name} (${p.code})` : "");
                      }}
                    />
                  </div>
                )}

                {supportsUnitMode && (
                  <div className="rounded-md bg-blue-50 p-3">
                    <label className="text-xs font-medium text-blue-800">
                      Tính số lượng theo
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, unitMode: "unit" })
                        }
                        className={`rounded px-3 py-1.5 text-sm ${
                          !isCarton
                            ? "bg-brand text-white"
                            : "bg-white text-gray-700 border border-gray-300"
                        }`}>
                        Theo gói (đơn lẻ)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, unitMode: "carton" })
                        }
                        className={`rounded px-3 py-1.5 text-sm ${
                          isCarton
                            ? "bg-brand text-white"
                            : "bg-white text-gray-700 border border-gray-300"
                        }`}>
                        Theo thùng (quy đổi)
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-blue-700">
                      {isCarton
                        ? "Ngưỡng và quà tính theo thùng. Khi lên đơn, hệ thống tự quy đổi số gói trong giỏ sang thùng theo định lượng đóng gói (conversionValue) của từng SP — cho phép gộp nhiều SP khác định lượng."
                        : "Ngưỡng và quà tính theo gói/đơn lẻ (hành vi mặc định)."}
                    </p>
                  </div>
                )}

                {NEEDS_BUY_QTY.includes(form.type) && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500">
                        Số lượng mua (X / N) {supportsUnitMode && `· ${unitLabel}`}
                      </label>
                      <input
                        type="number"
                        className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                        value={reward.buyQuantity || 0}
                        onChange={(e) =>
                          setReward({ buyQuantity: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500">
                        Số lượng tặng / mua kèm (Y / M){" "}
                        {supportsUnitMode && `· ${unitLabel}`}
                      </label>
                      <input
                        type="number"
                        className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                        value={reward.rewardQuantity || 0}
                        onChange={(e) =>
                          setReward({ rewardQuantity: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                )}

                {form.type === "GIFT_BY_INVOICE" && (
                  <div>
                    <label className="text-xs text-gray-500">Số lượng quà tặng</label>
                    <input
                      type="number"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={reward.rewardQuantity || 0}
                      onChange={(e) =>
                        setReward({ rewardQuantity: Number(e.target.value) })
                      }
                    />
                  </div>
                )}

                {showInvoiceDiscountValue && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500">Kiểu giảm</label>
                      <select
                        className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                        value={reward.rewardType}
                        onChange={(e) =>
                          setReward({
                            rewardType: e.target.value as PromotionReward["rewardType"],
                          })
                        }
                      >
                        <option value="discount_amount">Theo số tiền (đ)</option>
                        <option value="discount_percent">Theo phần trăm (%)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500">Giá trị giảm</label>
                      <input
                        type="number"
                        className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                        value={reward.rewardValue || 0}
                        onChange={(e) =>
                          setReward({ rewardValue: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                )}

                {form.type === "BUY_X_BUY_Y_PRICE" && (
                  <div>
                    <label className="text-xs text-gray-500">
                      Giá khuyến mãi mua kèm (đ)
                    </label>
                    <input
                      type="number"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={reward.rewardValue || 0}
                      onChange={(e) =>
                        setReward({ rewardValue: Number(e.target.value) })
                      }
                    />
                  </div>
                )}
              </section>

              {/* Điều kiện */}
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-700">Điều kiện áp dụng</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500">Ngày bắt đầu</label>
                    <input
                      type="datetime-local"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.startDate || ""}
                      onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Ngày kết thúc</label>
                    <input
                      type="datetime-local"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.endDate || ""}
                      onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500">Khung giờ từ</label>
                    <input
                      type="time"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.applyTimeFrom || ""}
                      onChange={(e) =>
                        setForm({ ...form, applyTimeFrom: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Khung giờ đến</label>
                    <input
                      type="time"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.applyTimeTo || ""}
                      onChange={(e) =>
                        setForm({ ...form, applyTimeTo: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-gray-500">
                    Ngày trong tuần (trống = mọi ngày)
                  </label>
                  <div className="mt-1 flex gap-2">
                    {WEEKDAYS.map((w) => (
                      <button
                        key={w.value}
                        type="button"
                        onClick={() => toggleWeekday(w.value)}
                        className={`rounded px-3 py-1 text-sm ${
                          form.applyWeekdays?.includes(w.value)
                            ? "bg-brand text-white"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500">Tổng tiền tối thiểu (đ)</label>
                    <input
                      type="number"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.minOrderValue}
                      onChange={(e) =>
                        setForm({ ...form, minOrderValue: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Số lượng tối thiểu</label>
                    <input
                      type="number"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.minQuantity}
                      onChange={(e) =>
                        setForm({ ...form, minQuantity: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500">Trần số tiền giảm (đ)</label>
                    <input
                      type="number"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.maxDiscountAmount ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          maxDiscountAmount: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">
                      Trần tổng toàn chương trình (mọi SP quà)
                    </label>
                    <input
                      type="number"
                      className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
                      value={form.maxRewardQuantity ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          maxRewardQuantity: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        })
                      }
                    />
                    <p className="mt-1 text-[11px] text-gray-400">
                      Tổng SL quà tối đa cộng dồn cả chương trình. Trần riêng
                      từng SP đặt ở mục Phần thưởng.
                    </p>
                  </div>
                </div>
              </section>
            </>
          )}

          {tab === "scope" && (
            <>
              {/* Chi nhánh */}
              <section className="rounded-lg border p-4">
                <h3 className="mb-3 text-sm font-semibold text-gray-800">Chi nhánh</h3>
                <RadioRow
                  checked={form.forAllBranch !== false}
                  onClick={() => setForm({ ...form, forAllBranch: true })}
                  label="Toàn hệ thống"
                />
                <RadioRow
                  checked={form.forAllBranch === false}
                  onClick={() => setForm({ ...form, forAllBranch: false })}
                  label="Chi nhánh cụ thể"
                />
                {form.forAllBranch === false && (
                  <div className="mt-2 flex flex-wrap gap-2 pl-7">
                    {(branches || []).map((b: any) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => toggleId("branchIds", b.id)}
                        className={`rounded px-3 py-1 text-sm ${
                          form.branchIds?.includes(b.id)
                            ? "bg-brand text-white"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Nhóm khách hàng */}
              <section className="rounded-lg border p-4">
                <h3 className="mb-3 text-sm font-semibold text-gray-800">
                  Nhóm khách hàng
                </h3>
                <RadioRow
                  checked={form.forAllCustomer !== false}
                  onClick={() => setForm({ ...form, forAllCustomer: true })}
                  label="Tất cả"
                />
                <RadioRow
                  checked={form.forAllCustomer === false}
                  onClick={() => setForm({ ...form, forAllCustomer: false })}
                  label="Nhóm khách hàng cụ thể"
                />
                {form.forAllCustomer === false && (
                  <div className="mt-2 flex flex-wrap gap-2 pl-7">
                    {groups.map((g: any) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleId("customerGroupIds", g.id)}
                        className={`rounded px-3 py-1 text-sm ${
                          form.customerGroupIds?.includes(g.id)
                            ? "bg-brand text-white"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {g.name}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Khách hàng cụ thể */}
              <section className="rounded-lg border p-4">
                <h3 className="mb-3 text-sm font-semibold text-gray-800">Khách hàng</h3>
                <div className="flex items-center gap-2">
                  <input
                    className="flex-1 rounded border border-gray-300 px-3 py-2 text-sm"
                    placeholder="Tìm khách hàng theo tên / SĐT..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                </div>
                {customerSearch && customers.length > 0 && (
                  <div className="mt-1 max-h-40 overflow-auto rounded border border-gray-200">
                    {customers.map((c: any) => (
                      <button
                        key={c.id}
                        type="button"
                        className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
                        onClick={() => {
                          if (!form.customerIds?.includes(c.id)) {
                            toggleId("customerIds", c.id);
                            setCustomerLabels((prev) => ({
                              ...prev,
                              [c.id]: `${c.name}${c.phone ? ` - ${c.phone}` : ""}`,
                            }));
                          }
                          setCustomerSearch("");
                        }}
                      >
                        {c.name}
                        {c.phone ? ` - ${c.phone}` : ""}
                      </button>
                    ))}
                  </div>
                )}
                {(form.customerIds?.length || 0) > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {form.customerIds!.map((id) => (
                      <span
                        key={id}
                        className="flex items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-xs"
                      >
                        {customerLabels[id] || `KH#${id}`}
                        <button
                          type="button"
                          onClick={() => toggleId("customerIds", id)}
                          className="text-gray-400 hover:text-red-500"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-xs text-gray-400">
                  Để trống nếu áp dụng cho mọi khách hàng (hoặc theo nhóm ở trên).
                </p>
              </section>

              {/* Người tạo giao dịch */}
              <section className="rounded-lg border p-4">
                <h3 className="mb-3 text-sm font-semibold text-gray-800">
                  Người tạo giao dịch
                </h3>
                <RadioRow
                  checked={form.forAllUser !== false}
                  onClick={() => setForm({ ...form, forAllUser: true })}
                  label="Tất cả"
                />
                <RadioRow
                  checked={form.forAllUser === false}
                  onClick={() => setForm({ ...form, forAllUser: false })}
                  label="Người tạo giao dịch cụ thể"
                />
                {form.forAllUser === false && (
                  <div className="mt-2 flex flex-wrap gap-2 pl-7">
                    {(usersList || []).map((u: any) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => toggleId("userIds", u.id)}
                        className={`rounded px-3 py-1 text-sm ${
                          form.userIds?.includes(u.id)
                            ? "bg-brand text-white"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {u.name}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <div className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <strong>Lưu ý:</strong> Chỉ thêm chương trình khuyến mãi cho chi nhánh
                được phân quyền.
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t px-5 py-3">
          <button
            onClick={onClose}
            className="rounded border border-gray-300 px-4 py-2 text-sm"
          >
            Bỏ qua
          </button>
          <button
            onClick={handleSubmit}
            disabled={createMut.isPending || updateMut.isPending}
            className="rounded bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark transition-colors disabled:opacity-50"
          >
            {isEdit ? "Lưu thay đổi" : "Lưu (F9)"}
          </button>
        </div>
      </div>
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
      onClick={onClick}
      className="flex w-full items-center gap-3 py-1.5 text-left"
    >
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
          checked ? "border-brand" : "border-gray-300"
        }`}
      >
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}
      </span>
      <span className="text-sm">{label}</span>
    </button>
  );
}
