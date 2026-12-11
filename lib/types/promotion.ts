export type PromotionType =
  | "INVOICE_DISCOUNT"
  | "PRODUCT_DISCOUNT"
  | "BUY_X_GET_Y"
  | "BUY_N_GET_M_SAME"
  | "BUY_X_BUY_Y_PRICE"
  | "GIFT_BY_INVOICE"
  | "CATEGORY_DISCOUNT";

export type RewardType =
  | "discount_percent"
  | "discount_amount"
  | "gift"
  | "discounted_buy";

export type PromotionStatus =
  | "draft"
  | "running"
  | "paused"
  | "stopped"
  | "expired";

export const PROMOTION_TYPE_LABELS: Record<PromotionType, string> = {
  INVOICE_DISCOUNT: "Giảm giá hóa đơn",
  PRODUCT_DISCOUNT: "Giảm giá hàng hóa",
  BUY_X_GET_Y: "Mua X tặng Y",
  BUY_N_GET_M_SAME: "Mua N tặng M cùng loại",
  BUY_X_BUY_Y_PRICE: "Mua X mua kèm Y giá KM",
  GIFT_BY_INVOICE: "Quà tặng theo hóa đơn",
  CATEGORY_DISCOUNT: "Giảm giá theo nhóm hàng",
};

export const PROMOTION_STATUS_LABELS: Record<PromotionStatus, string> = {
  draft: "Nháp",
  running: "Đang chạy",
  paused: "Tạm dừng",
  stopped: "Đã ngừng",
  expired: "Hết hạn",
};

// Nguồn trừ tồn của CTKM sinh quà.
// all       = hàng mua (X) + quà (Y) trừ tồn khuyến mãi
// gift_only = chỉ quà (Y) trừ tồn khuyến mãi, hàng mua trừ tồn thường
// none      = tất cả trừ tồn thường
export type PromoStockMode = "all" | "gift_only" | "none";

export const PROMO_STOCK_MODE_LABELS: Record<PromoStockMode, string> = {
  all: "Hàng mua + quà trừ tồn KM",
  gift_only: "Chỉ quà trừ tồn KM",
  none: "Tất cả trừ tồn thường",
};

export interface PromotionProductRef {
  productId?: number | null;
  // Bộ lọc (khi không chọn SP cụ thể): AND mọi tiêu chí có giá trị.
  categoryName?: string | null;
  tradeMarkId?: number | null;
  // Đơn vị cơ bản của SP — "dạng đóng gói" (Túi, Chai…).
  unitName?: string | null;
  // Chỉ dùng cho rewardItems (Y): trần lifetime riêng cho dòng quà này.
  rewardLimit?: number | null;
}

export interface PromotionReward {
  id?: number;
  buyProductId?: number | null;
  buyCategoryName?: string | null;
  buyQuantity?: number;
  rewardType: RewardType;
  rewardProductId?: number | null;
  rewardQuantity?: number;
  rewardValue?: number;
  buyItems?: PromotionProductRef[];
  rewardItems?: PromotionProductRef[];
  // SP loại trừ khỏi mọi nhóm hàng/bộ lọc của CT (cả X lẫn Y).
  // SP hoặc bộ lọc nhóm/TH/đơn vị bị loại khỏi mọi dòng X/Y (vd nhóm "Mẫu thử").
  excludeItems?: PromotionProductRef[];
  buyProduct?: { id: number; name: string; code: string };
  rewardProduct?: { id: number; name: string; code: string };
}

export interface Promotion {
  id: number;
  code: string;
  name: string;
  type: PromotionType;
  description?: string;
  isActive: boolean;
  status: PromotionStatus;
  priority: number;
  stackable: boolean;
  deductPromoStock?: boolean;
  promoStockMode?: PromoStockMode;
  startDate?: string | null;
  endDate?: string | null;
  applyTimeFrom?: string | null;
  applyTimeTo?: string | null;
  applyWeekdays: number[];
  forAllBranch: boolean;
  forAllCustomer: boolean;
  forAllUser: boolean;
  minOrderValue: number;
  minQuantity: number;
  maxDiscountAmount?: number | null;
  maxRewardQuantity?: number | null;
  usageLimit?: number | null;
  usageCount: number;
  autoApply: boolean;
  // Chế độ tính số lượng: "unit" (gói) | "carton" (thùng).
  unitMode?: string;
  rewards: PromotionReward[];
  branches?: { branchId: number }[];
  customers?: { customerId: number; customer?: { id: number; name: string; phone?: string } }[];
  customerGroups?: { customerGroupId: number }[];
  users?: { userId: number }[];
  products?: {
    role: string; // buy | reward | exclude
    productId?: number | null;
    categoryName?: string | null;
    tradeMarkId?: number | null;
    unitName?: string | null;
    rewardLimit?: number | null;
    product?: { id: number; name: string; code: string };
  }[];
  _count?: { logs: number };
  createdAt: string;
  updatedAt: string;
}

export interface PromotionLog {
  id: number;
  invoiceId?: number | null;
  orderId?: number | null;
  promotionId: number;
  promotionCode: string;
  promotionName: string;
  type: PromotionType;
  discountAmount: number;
  giftValue: number;
  status: "applied" | "reverted";
  createdAt: string;
  invoice?: { id: number; code: string } | null;
  order?: { id: number; code: string } | null;
}

export interface PromotionUsageDoc {
  id: number;
  code: string;
  date: string;
  status?: number;
  statusValue?: string | null;
}

export interface PromotionUsage {
  orders: PromotionUsageDoc[];
  invoices: PromotionUsageDoc[];
}

export interface PromotionStatsItem {
  productId: number;
  code: string;
  name: string;
  soldQty: number;
  promoQty: number;
  onHand?: number;
  damagedQuantity?: number;
  nearExpiryQuantity?: number;
  promoQuantity?: number;
}

export interface PromotionStatsPerProduct {
  productId: number;
  code: string;
  name: string;
  rewardLimit: number | null;
  rewardIssued: number;
  rewardRemaining: number | null;
  onHand?: number;
  damagedQuantity?: number;
  nearExpiryQuantity?: number;
  promoQuantity?: number;
}

export interface PromotionStats {
  items: PromotionStatsItem[];
  totals: { soldQty: number; promoQty: number };
  limits: {
    usageLimit: number | null;
    usageCount: number;
    usageRemaining: number | null;
    maxRewardQuantity: number | null;
    rewardIssued: number;
    rewardRemaining: number | null;
    perProduct?: PromotionStatsPerProduct[];
  };
}

export interface PromotionFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  type?: string;
  status?: string;
  branchId?: number;
}

export interface CreatePromotionPayload {
  code: string;
  name: string;
  type: PromotionType;
  description?: string;
  isActive?: boolean;
  priority?: number;
  stackable?: boolean;
  deductPromoStock?: boolean;
  promoStockMode?: PromoStockMode;
  startDate?: string | null;
  endDate?: string | null;
  applyTimeFrom?: string | null;
  applyTimeTo?: string | null;
  applyWeekdays?: number[];
  forAllBranch?: boolean;
  forAllCustomer?: boolean;
  forAllUser?: boolean;
  minOrderValue?: number;
  minQuantity?: number;
  maxDiscountAmount?: number | null;
  maxRewardQuantity?: number | null;
  usageLimit?: number | null;
  autoApply?: boolean;
  // Chế độ tính số lượng: "unit" (gói) | "carton" (thùng). Mặc định "unit".
  unitMode?: string;
  branchIds?: number[];
  customerIds?: number[];
  customerGroupIds?: number[];
  userIds?: number[];
  rewards: PromotionReward[];
}

// ---- Evaluate (dùng ở POS) ----

export interface EvaluateItem {
  productId: number;
  quantity: number;
  price: number;
  discount?: number;
  // Opt-in per-line: promotionId mà thu ngân bật KM cho dòng này.
  enabledPromotionIds?: number[];
}

export interface PromoGiftLine {
  productId: number;
  productName?: string;
  productCode?: string;
  quantity: number;
  price: number;
  lineType: "gift";
  isGift: true;
  promotionId: number;
  // Tồn được phép khuyến mãi (promoQuantity) tại chi nhánh.
  availableStock: number;
  stockEnough: boolean;
}

export interface PromoDiscountedBuyLine {
  productId: number;
  productName?: string;
  productCode?: string;
  maxQuantity: number;
  promoPrice: number;
  lineType: "discounted_buy";
  promotionId: number;
  // Tồn được phép khuyến mãi (promoQuantity) tại chi nhánh.
  availableStock: number;
}

export interface PromoDiscountLine {
  productId: number;
  perUnitDiscount: number;
  quantity: number;
  promotionId: number;
}

export interface RewardOption {
  productId: number;
  productName?: string;
  productCode?: string;
  // Tồn được phép khuyến mãi (promoQuantity) tại chi nhánh.
  availableStock: number;
  // Số quà còn được tặng (lifetime) cho SP này. null = không giới hạn.
  remaining?: number | null;
  // Số gói/thùng (Product.conversionValue) — FE quy đổi quà (thùng) → gói
  // khi phân bổ ở carton mode.
  conversionValue?: number;
}

/**
 * Mua N tặng M cộng dồn: suất ghép (gom từ phần lẻ nhiều SP) được đổi giữa các
 * SP đã mua cùng giá/thùng; suất đủ N của riêng 1 SP bị khóa.
 */
export interface GiftSwap {
  totalTimes: number;
  perTime: number; // SL quà mỗi suất, đơn vị CT (gói/thùng)
  defaultTimes: Record<number, number>;
  lockedTimes: Record<number, number>;
  groups: { times: number; productIds: number[] }[];
}

export interface EligiblePromotion {
  promotionId: number;
  code: string;
  name: string;
  type: PromotionType;
  autoApply: boolean;
  selected: boolean;
  scope: string;
  priority: number;
  stackable: boolean;
  deductPromoStock?: boolean;
  promoStockMode?: PromoStockMode;
  // true: hệ thống tự chọn SP quà (Mua N tặng M: SP đơn giá thấp nhất mỗi
  // suất). Chỉ đổi được suất ghép khi có giftSwap.
  autoGift?: boolean;
  giftSwap?: GiftSwap;
  discountAmount: number;
  giftLines: PromoGiftLine[];
  discountedBuyLines: PromoDiscountedBuyLine[];
  discountLines: PromoDiscountLine[];
  rewardQuantity?: number;
  rewardOptions?: RewardOption[];
  promoPrice?: number;
  requiresChoice?: boolean;
  matchedProductIds?: number[];
  triggerProductId?: number;
  // Cộng dồn: gộp tổng SL mọi mã X, không neo 1 triggerProductId.
  cumulative?: boolean;
  // Số suất (số lần đạt ngưỡng) — dùng để phân bổ quà theo suất.
  rewardTimes?: number;
  // Chế độ tính: "unit" (gói) | "carton" (thùng).
  unitMode?: string;
}

// Tiến độ tích lũy KM sinh quà (kể cả chưa đạt ngưỡng) — FE hiển thị thanh tiến độ.
export interface PromotionProgress {
  promotionId: number;
  code: string;
  name: string;
  type: PromotionType;
  stackable: boolean;
  matchedProductIds: number[];
  currentQuantity: number;
  requiredQuantity: number;
  completedTimes: number;
  remainingToNextReward: number;
  rewardQuantityPerTime: number;
  earnedRewardQuantity: number;
  // Chế độ tính: "unit" (gói) | "carton" (thùng) — để FE gắn nhãn đơn vị.
  unitMode?: string;
}

export interface EvaluateResult {
  subtotal: number;
  totalQuantity: number;
  eligiblePromotions: EligiblePromotion[];
  conflicts: { promotionIds: number[]; reason: string }[];
  estimatedDiscount: number;
  estimatedTotalAfter: number;
  progress: PromotionProgress[];
}

export interface RewardSelection {
  productId: number;
  rewardTimes: number;
}

export interface AppliedPromotion {
  promotionId: number;
  triggerProductId?: number;
  giftProductId?: number;
  giftQuantity?: number;
  discountedBuyProductId?: number;
  discountedBuyQuantity?: number;
  // KM cộng dồn: phân bổ quà theo nhiều SP (mỗi SP nhận n suất).
  rewardSelections?: RewardSelection[];
}
