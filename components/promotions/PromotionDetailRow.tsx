"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  usePromotion,
  usePromotionUsage,
  usePromotionStats,
} from "@/lib/hooks/usePromotions";
import {
  Promotion,
  PromotionReward,
  PromotionUsageDoc,
  PromotionStats,
  PROMOTION_TYPE_LABELS,
  PROMOTION_STATUS_LABELS,
  PROMO_STOCK_MODE_LABELS,
} from "@/lib/types/promotion";
import { describeProductRef, useTrademarkNames } from "./MultiProductPicker";
import { formatCurrency } from "@/lib/utils";
import { CodeLink } from "../shared/CodeLink";
import { DocumentPreviewModal } from "../shared/DocumentPreviewModal";

interface Props {
  promotionId: number;
  colSpan: number;
}

const statusColor: Record<string, string> = {
  draft: "bg-gray-100 text-gray-700",
  running: "bg-green-100 text-green-700",
  paused: "bg-yellow-100 text-yellow-700",
  stopped: "bg-red-100 text-red-700",
  expired: "bg-gray-200 text-gray-500",
};

const WEEKDAY_LABELS = ["", "T2", "T3", "T4", "T5", "T6", "T7", "CN"];

// Loại KM dùng nhiều SP/nhóm (lưu ở bảng products), không dùng buyProduct/rewardProduct đơn.
const MULTI_TYPES = ["BUY_X_GET_Y", "BUY_X_BUY_Y_PRICE"];
// Loại sinh quà → có cấu hình nguồn trừ tồn.
const GIFT_TYPES = ["BUY_X_GET_Y", "BUY_N_GET_M_SAME", "GIFT_BY_INVOICE"];

function fmtDateTime(d?: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function productLabel(p?: { name: string; code: string } | null) {
  if (!p) return "";
  return `${p.code} - ${p.name}`;
}

/** Gộp danh sách SP/nhóm theo role từ promotion.products. */
function listProductsByRole(
  promo: Promotion,
  role: "buy" | "reward" | "exclude",
  trademarkNames: Record<number, string> = {}
): string {
  const items = (promo.products || []).filter((p) => p.role === role);
  if (items.length === 0) return "";
  return items
    .map((p) =>
      p.product
        ? productLabel(p.product)
        : p.categoryName || p.tradeMarkId || p.unitName
          ? `nhóm ${describeProductRef(p, {}, trademarkNames).replace("🏷 ", "")}`
          : "sản phẩm"
    )
    .join(", ");
}

/** "thùng" khi CT tính theo thùng, rỗng khi theo gói. */
const unitWord = (promo: Promotion) =>
  promo.unitMode === "carton" ? " thùng" : "";

/** Mô tả "Điều kiện mua hàng" cho 1 reward theo loại KM. */
function buyConditionText(
  promo: Promotion,
  rw: PromotionReward,
  trademarkNames: Record<number, string>
): string {
  const qty = Number(rw.buyQuantity || 0);
  const excluded = listProductsByRole(promo, "exclude", trademarkNames);
  const excludeText = excluded ? ` (trừ ${excluded})` : "";
  switch (promo.type) {
    case "BUY_X_GET_Y":
    case "BUY_X_BUY_Y_PRICE": {
      const list = listProductsByRole(promo, "buy", trademarkNames);
      return `Mua ${qty}${unitWord(promo)} ${list || "sản phẩm"}${excludeText}`;
    }
    case "BUY_N_GET_M_SAME": {
      const list =
        listProductsByRole(promo, "buy", trademarkNames) ||
        (rw.buyProduct ? productLabel(rw.buyProduct) : "sản phẩm");
      return `Mua ${qty}${unitWord(promo)} ${list}${excludeText}${
        promo.stackable ? " · cộng dồn" : ""
      }`;
    }
    case "PRODUCT_DISCOUNT":
      return rw.buyProduct
        ? `Mua ${productLabel(rw.buyProduct)}`
        : "Sản phẩm áp dụng";
    case "CATEGORY_DISCOUNT":
      return rw.buyCategoryName
        ? `Nhóm hàng "${rw.buyCategoryName}"${excludeText}`
        : "Nhóm hàng áp dụng";
    case "INVOICE_DISCOUNT":
    case "GIFT_BY_INVOICE":
      return Number(promo.minOrderValue) > 0
        ? `Hóa đơn từ ${formatCurrency(promo.minOrderValue)}`
        : "Mọi hóa đơn";
    default:
      return "—";
  }
}

/** Mô tả "Khuyến mại" cho 1 reward theo loại KM. */
function rewardText(
  promo: Promotion,
  rw: PromotionReward,
  trademarkNames: Record<number, string>
): string {
  const rewardQty = Number(rw.rewardQuantity || 0);

  if (promo.type === "BUY_X_GET_Y") {
    const list = listProductsByRole(promo, "reward", trademarkNames);
    return `Tặng ${rewardQty}${unitWord(promo)} ${list || "sản phẩm"}`;
  }
  if (promo.type === "BUY_X_BUY_Y_PRICE") {
    const list = listProductsByRole(promo, "reward", trademarkNames);
    return `Mua kèm ${rewardQty}${unitWord(promo)} ${
      list || "sản phẩm"
    } giá ${formatCurrency(rw.rewardValue || 0)}`;
  }
  if (promo.type === "BUY_N_GET_M_SAME") {
    return promo.stackable
      ? `Tặng ${rewardQty}${unitWord(promo)} mỗi suất: SP có đơn giá bán thấp nhất trong suất (tự chọn)`
      : `Tặng ${rewardQty}${unitWord(promo)} cùng loại`;
  }

  switch (rw.rewardType) {
    case "discount_percent":
      return `Giảm ${Number(rw.rewardValue || 0)}%${
        promo.maxDiscountAmount
          ? ` (tối đa ${formatCurrency(promo.maxDiscountAmount)})`
          : ""
      }`;
    case "discount_amount":
      return `Giảm ${formatCurrency(rw.rewardValue || 0)}`;
    case "gift":
      return rw.rewardProduct
        ? `Tặng ${rewardQty} ${productLabel(rw.rewardProduct)}`
        : `Tặng ${rewardQty} sản phẩm`;
    case "discounted_buy":
      return `Mua kèm ${rewardQty} ${
        rw.rewardProduct ? productLabel(rw.rewardProduct) : "sản phẩm"
      } giá ${formatCurrency(rw.rewardValue || 0)}`;
    default:
      return "—";
  }
}

export function PromotionDetailRow({ promotionId, colSpan }: Props) {
  const { data: promotion, isLoading } = usePromotion(promotionId);
  const trademarkNames = useTrademarkNames();
  const { data: usage, isLoading: isLoadingUsage } =
    usePromotionUsage(promotionId);
  const { data: stats, isLoading: isLoadingStats } =
    usePromotionStats(promotionId);
  const [activeTab, setActiveTab] = useState("info");

  if (isLoading) {
    return (
      <tr className="bg-blue-50">
        <td colSpan={colSpan} className="px-6 py-8">
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            <span className="text-gray-600">
              Đang tải chi tiết khuyến mãi...
            </span>
          </div>
        </td>
      </tr>
    );
  }

  if (!promotion) {
    return (
      <tr className="bg-red-50">
        <td colSpan={colSpan} className="px-6 py-4 text-center text-red-600">
          Không tìm thấy chương trình khuyến mãi
        </td>
      </tr>
    );
  }

  const TABS = [
    { value: "info", label: "Thông tin" },
    { value: "orders", label: "Đơn đặt hàng có khuyến mại" },
    { value: "invoices", label: "Hóa đơn có khuyến mại" },
    { value: "stats", label: "Thống kê hàng khuyến mãi" },
  ];

  const effectiveText = `${fmtDateTime(promotion.startDate)} - ${fmtDateTime(
    promotion.endDate
  )}`;
  const timeText =
    promotion.applyTimeFrom && promotion.applyTimeTo
      ? `${promotion.applyTimeFrom} - ${promotion.applyTimeTo}`
      : null;
  const weekdaysText =
    promotion.applyWeekdays && promotion.applyWeekdays.length > 0
      ? promotion.applyWeekdays.map((d) => WEEKDAY_LABELS[d]).join(", ")
      : null;

  return (
    <tr>
      <td
        colSpan={colSpan}
        className="border-b-2 border-l-2 border-r-2 border-blue-500 bg-gray-50">
        <div className="bg-white p-4">
          {/* Header */}
          <div className="mb-4 border-b border-gray-200 pb-3">
            <div className="mb-3 flex items-center gap-2">
              <span className="text-lg font-bold text-gray-900">
                {promotion.name}
              </span>
              <span className="text-sm font-medium text-gray-500">
                {promotion.code}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  statusColor[promotion.status] || "bg-gray-100"
                }`}>
                {PROMOTION_STATUS_LABELS[promotion.status]}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {TABS.map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => setActiveTab(tab.value)}
                  className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeTab === tab.value
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tab: Thông tin */}
          {activeTab === "info" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1 border-b pb-1">
                  <label className="text-xs text-gray-500">Hiệu lực</label>
                  <span className="text-sm text-gray-900">{effectiveText}</span>
                  {timeText && (
                    <span className="text-xs text-gray-500">
                      Khung giờ: {timeText}
                    </span>
                  )}
                  {weekdaysText && (
                    <span className="text-xs text-gray-500">
                      Ngày: {weekdaysText}
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1 border-b pb-1">
                  <label className="text-xs text-gray-500">
                    Hình thức khuyến mại
                  </label>
                  <span className="text-sm text-gray-900">
                    {PROMOTION_TYPE_LABELS[promotion.type]}
                  </span>
                </div>
                {GIFT_TYPES.includes(promotion.type) && (
                  <div className="flex flex-col gap-1 border-b pb-1">
                    <label className="text-xs text-gray-500">
                      Nguồn trừ tồn kho
                    </label>
                    <span className="text-sm text-gray-900">
                      {promotion.type === "GIFT_BY_INVOICE"
                        ? promotion.promoStockMode === "none"
                          ? "Quà trừ tồn thường"
                          : "Quà trừ tồn KM"
                        : PROMO_STOCK_MODE_LABELS[
                            promotion.promoStockMode ||
                              (promotion.deductPromoStock === false
                                ? "gift_only"
                                : "all")
                          ]}
                    </span>
                  </div>
                )}
                <div className="flex flex-col gap-1 border-b pb-1">
                  <label className="text-xs text-gray-500">Chi nhánh</label>
                  <span className="text-sm text-gray-900">
                    {promotion.forAllBranch
                      ? "Tất cả chi nhánh"
                      : `${promotion.branches?.length ?? 0} chi nhánh`}
                  </span>
                </div>
                <div className="flex flex-col gap-1 border-b pb-1">
                  <label className="text-xs text-gray-500">
                    Nhóm khách hàng
                  </label>
                  <span className="text-sm text-gray-900">
                    {promotion.forAllCustomer
                      ? "Tất cả nhóm khách hàng"
                      : `${
                          (promotion.customerGroups?.length ?? 0) +
                          (promotion.customers?.length ?? 0)
                        } nhóm/khách hàng`}
                  </span>
                </div>
                <div className="flex flex-col gap-1 border-b pb-1">
                  <label className="text-xs text-gray-500">
                    Người tạo giao dịch
                  </label>
                  <span className="text-sm text-gray-900">
                    {promotion.forAllUser
                      ? "Tất cả người tạo giao dịch"
                      : `${promotion.users?.length ?? 0} người`}
                  </span>
                </div>
              </div>

              {promotion.description && (
                <div className="text-sm text-gray-600">
                  {promotion.description}
                </div>
              )}

              {/* Điều kiện khuyến mại */}
              <div className="rounded-lg border border-gray-200 p-3">
                <h4 className="mb-3 text-sm font-semibold text-gray-700">
                  Điều kiện khuyến mại
                </h4>
                <div className="overflow-hidden rounded-lg border border-gray-200">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 bg-gray-100">
                        <th className="w-16 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-600">
                          STT
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
                          Điều kiện mua hàng
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
                          Khuyến mại
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {promotion.rewards?.length ? (
                        promotion.rewards.map((rw, idx) => (
                          <tr key={rw.id ?? idx}>
                            <td className="px-3 py-2 text-center text-sm text-gray-700">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2 text-sm text-gray-800">
                              {buyConditionText(promotion, rw, trademarkNames)}
                            </td>
                            <td className="px-3 py-2 text-sm text-gray-800">
                              {rewardText(promotion, rw, trademarkNames)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={3}
                            className="px-3 py-6 text-center text-sm text-gray-400">
                            Chưa có cấu hình phần thưởng
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Tab: Đơn đặt hàng có khuyến mại */}
          {activeTab === "orders" && (
            <UsageTable
              entity="order"
              docs={usage?.orders || []}
              loading={isLoadingUsage}
              emptyText="Chưa có đơn đặt hàng nào áp dụng chương trình này"
            />
          )}

          {/* Tab: Hóa đơn có khuyến mại */}
          {activeTab === "invoices" && (
            <UsageTable
              entity="invoice"
              docs={usage?.invoices || []}
              loading={isLoadingUsage}
              emptyText="Chưa có hóa đơn nào áp dụng chương trình này"
            />
          )}

          {/* Tab: Thống kê hàng khuyến mãi */}
          {activeTab === "stats" && (
            <StatsPanel stats={stats} loading={isLoadingStats} />
          )}
        </div>
      </td>
    </tr>
  );
}

function UsageTable({
  entity,
  docs,
  loading,
  emptyText,
}: {
  entity: "order" | "invoice";
  docs: PromotionUsageDoc[];
  loading?: boolean;
  emptyText: string;
}) {
  const [preview, setPreview] = useState<{ id: number; code: string } | null>(
    null
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        <span className="text-gray-600">Đang tải...</span>
      </div>
    );
  }
  if (!docs.length) {
    return (
      <p className="py-8 text-center text-sm text-gray-400">{emptyText}</p>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-100">
            <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              {entity === "order" ? "Mã đơn hàng" : "Mã hóa đơn"}
            </th>
            <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              Thời gian
            </th>
            <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-600">
              Trạng thái
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {docs.map((d) => (
            <tr key={d.id} className="hover:bg-gray-50">
              <td className="px-3 py-2 text-sm">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreview({ id: d.id, code: d.code });
                  }}
                  className="text-brand hover:underline font-medium">
                  {d.code}
                </button>
              </td>
              <td className="px-3 py-2 text-xs text-gray-600">
                {fmtDateTime(d.date)}
              </td>
              <td className="px-3 py-2 text-center text-sm text-gray-700">
                {d.statusValue || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {preview && (
        <DocumentPreviewModal
          type={entity}
          id={preview.id}
          code={preview.code}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

function fmtQty(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toLocaleString("vi-VN");
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-1 text-xl font-semibold text-gray-900">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-gray-500">{sub}</div>}
    </div>
  );
}

function StatsPanel({
  stats,
  loading,
}: {
  stats?: PromotionStats;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        <span className="text-gray-600">Đang tải...</span>
      </div>
    );
  }
  if (!stats) {
    return (
      <p className="py-8 text-center text-sm text-gray-400">
        Chưa có dữ liệu thống kê
      </p>
    );
  }

  const { totals, limits, items } = stats;
  const usageText =
    limits.usageLimit != null
      ? `${limits.usageCount} / ${limits.usageLimit}`
      : String(limits.usageCount);
  const usageSub =
    limits.usageRemaining != null
      ? `Còn lại: ${limits.usageRemaining}`
      : "Không giới hạn lượt";
  const rewardText =
    limits.maxRewardQuantity != null
      ? `${fmtQty(limits.rewardIssued)} / ${fmtQty(limits.maxRewardQuantity)}`
      : fmtQty(limits.rewardIssued);
  const rewardSub =
    limits.rewardRemaining != null
      ? `Còn lại: ${fmtQty(limits.rewardRemaining)}`
      : "Không giới hạn SL";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Tổng hàng bán" value={fmtQty(totals.soldQty)} />
        <StatCard
          label="Tổng hàng khuyến mãi"
          value={fmtQty(totals.promoQty)}
        />
        <StatCard label="Lượt dùng" value={usageText} sub={usageSub} />
        <StatCard label="SL khuyến mãi" value={rewardText} sub={rewardSub} />
      </div>

      {limits.perProduct && limits.perProduct.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <div className="border-b border-gray-200 bg-gray-100 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
            Trần SL tặng theo sản phẩm
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Mã hàng
                </th>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Tên hàng
                </th>
                <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Đã tặng / Trần
                </th>
                <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Còn theo trần
                </th>
                <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Tồn KM
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {limits.perProduct.map((pp) => (
                <tr key={pp.productId} className="hover:bg-gray-50">
                  <td className="px-3 py-2 text-sm font-medium text-gray-800">
                    <CodeLink entity="product" code={pp.code} />
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-700">{pp.name}</td>
                  <td className="px-3 py-2 text-center text-sm text-gray-800">
                    {fmtQty(pp.rewardIssued)}
                    {" / "}
                    {pp.rewardLimit != null ? fmtQty(pp.rewardLimit) : "∞"}
                  </td>
                  <td
                    className={`px-3 py-2 text-center text-sm font-medium ${
                      pp.rewardRemaining != null && pp.rewardRemaining <= 0
                        ? "text-red-600"
                        : "text-gray-800"
                    }`}>
                    {pp.rewardRemaining != null
                      ? fmtQty(pp.rewardRemaining)
                      : "∞"}
                  </td>
                  <td
                    className={`px-3 py-2 text-center text-sm font-medium ${
                      (pp.promoQuantity ?? 0) <= 0
                        ? "text-red-600"
                        : "text-brand"
                    }`}>
                    {fmtQty(pp.promoQuantity ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">
          Chưa có hàng hóa nào được ghi nhận
        </p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <div className="border-b border-gray-200 bg-gray-100 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
            Sản phẩm điều kiện mua
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Mã hàng
                </th>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Tên hàng
                </th>
                <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-600">
                  SL bán
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {items.map((it) => (
                <tr key={it.productId} className="hover:bg-gray-50">
                  <td className="px-3 py-2 text-sm font-medium text-gray-800">
                    <CodeLink entity="product" code={it.code} />
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-700">{it.name}</td>
                  <td className="px-3 py-2 text-center text-sm text-gray-800">
                    {fmtQty(it.soldQty)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
