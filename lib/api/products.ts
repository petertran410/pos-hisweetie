import { apiClient } from "@/lib/config/api";

export interface ProductComponent {
  id: number;
  comboProductId: number;
  componentProductId: number;
  quantity: number;
  inputMode?: string;
  formulaId?: number | null;
  componentProduct: Product;
}

/** Nguyên liệu NSX bổ sung của công thức gửi đi — định lượng cho 1 thành phẩm. */
export interface ProductFormulaNsxLine {
  id?: number;
  productId: number;
  quantity: number | string;
  unit: string;
  unitPrice: number | string;
  priceUnit: string;
  sortOrder?: number;
  product?: { id: number; code: string; name: string; unit?: string | null };
}

/**
 * Công thức thành phần của hàng sản xuất (type 4).
 * isExternal = công thức gửi đi sản xuất: có nguyên liệu NSX, phí gia công / 1 sp,
 * tiền tệ; không bao giờ là mặc định, không dùng cho sản xuất nội bộ.
 */
export interface ProductFormula {
  id: number;
  productId: number;
  name: string;
  isDefault: boolean;
  sortOrder: number;
  components: ProductComponent[];
  isExternal?: boolean;
  processingFeePerUnit?: number | string;
  currency?: "VND" | "CNY";
  nsxLines?: ProductFormulaNsxLine[];
}

export interface ProductQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  /** Bán hàng sự kiện: chỉ SP trong phiếu chuyển của sự kiện */
  salesEventId?: number;
  categoryIds?: string;
  isActive?: boolean;
  branchId?: number;
  branchIds?: number[];
  type?: number;
  types?: number[];
  isDirectSale?: boolean;
  parentName?: string;
  middleName?: string;
  childName?: string;
  parentNames?: string[];
  middleNames?: string[];
  childNames?: string[];
  cargoType?: "COLD" | "NORMAL";
  tradeMarkIds?: number[];
  stockStatus?: string;
  conditionStatus?: "damaged" | "nearExpiry" | "any";
  priceBookId?: number;
  onlyInPriceBook?: boolean;
  orderBy?: string;
  orderDirection?: "asc" | "desc";
  // Filter theo nhà máy / NCC (mới)
  supplierId?: number;
  factoryId?: number;
  factoryRelation?: "primary" | "backup" | "either";
  // Filter theo thời gian tạo sản phẩm (ISO string)
  fromCreatedDate?: string;
  toCreatedDate?: string;
}

export interface Inventory {
  id: number;
  productId: number;
  productCode: string;
  productName: string;
  branchId: number;
  branchName: string;
  cost: number;
  onHand: number;
  reserved: number;
  onOrder: number;
  minQuality: number;
  maxQuality: number;
  totalWeight?: number;
  damagedQuantity: number;
  nearExpiryQuantity: number;
  promoQuantity?: number;
  createdAt: string;
  updatedAt: string;
  branch?: { id: number; name: string; isActive: boolean };
}

export interface ProductPublicationLocation {
  publisher?: string;
  address?: string;
  cityCode?: string;
  cityName?: string;
  districtCode?: string;
  districtName?: string;
  wardCode?: string;
  wardName?: string;
  newCityCode?: string;
  newCityName?: string;
  newWardCode?: string;
  newWardName?: string;
}

export interface Product {
  id: number;
  code: string;
  name: string;
  fullName?: string;
  description?: string;
  orderTemplate?: string;
  type: number;
  parentName?: string;
  middleName?: string;
  childName?: string;
  /** Sản phẩm thuộc Misa nào (1 | 2); misa_code là mã bên Misa đó. */
  misa_company?: number;
  misa_code?: string;
  misa_name?: string;
  misa_unit?: string;
  tradeMarkId?: number;
  variantId?: number;
  basePrice: number;
  weight?: number;
  weightUnit?: string;
  vat?: number;
  shippingWeight?: number;
  shippingWeightUnit?: string;
  /** Phân loại hàng hoá phục vụ leadtime chuyển kho. */
  cargoType?: "COLD" | "NORMAL" | null;
  unit?: string;
  conversionValue?: number;
  masterProductId?: number;
  attributes?: { id?: number; name: string; value: string }[];
  isActive: boolean;
  isDirectSale: boolean;
  isPieceUnit?: boolean;
  isRewardPoint?: boolean;
  allowsSale?: boolean;
  createdAt: string;
  updatedAt: string;
  tradeMark?: { id: number; name: string };
  variant?: { id: number; name: string };
  images?: { id: number; image: string; isPrimary?: boolean }[];
  documents?: {
    id: number;
    url: string;
    originalName?: string;
    mimetype?: string;
    size?: number;
  }[];
  comboComponents?: ProductComponent[];
  formulas?: ProductFormula[];
  inventories?: Inventory[];
  publicationLocation?: ProductPublicationLocation;
  publicationDate?: string;
  publicationLink?: string;
  /**
   * Danh sách nhà máy của sản phẩm — nguồn chân lý.
   * Một sản phẩm gắn được nhiều nhà máy chính và nhiều nhà máy backup.
   */
  factoryMappings?: ProductFactoryMapping[];
}

export interface ProductFactoryMapping {
  id: number;
  factoryId: number;
  role: "primary" | "backup";
  /** 0 = ưu tiên cao nhất. */
  priority: number;
  isActive: boolean;
  referencePrice: number | null;
  currency: string | null;
  exchangeRate: number | null;
  moq: number | null;
  moqValue: number | null;
  moqBasis: string | null;
  moqUnit: string | null;
  moqIncrement: number | null;
  leadtimeDays: number | null;
  note: string | null;
  factory: {
    id: number;
    code?: string | null;
    name: string;
    country?: string | null;
    currency?: string | null;
  } | null;
}

export interface ProductsResponse {
  data: Product[];
  total: number;
  page: number;
  limit: number;
}

export const productsApi = {
  async getProducts(params?: {
    page?: number;
    limit?: number;
    search?: string;
    categoryIds?: string;
    isActive?: boolean;
    branchId?: number;
    branchIds?: number[];
  }): Promise<ProductsResponse> {
    const queryParams = new URLSearchParams();

    if (params?.page) queryParams.append("page", params.page.toString());
    if (params?.limit) queryParams.append("limit", params.limit.toString());
    if (params?.search) queryParams.append("search", params.search);
    if (params?.categoryIds)
      queryParams.append("categoryIds", params.categoryIds);
    if (params?.isActive !== undefined)
      queryParams.append("isActive", params.isActive.toString());
    if (params?.branchId)
      queryParams.append("branchId", params.branchId.toString());
    if (params?.branchIds) {
      params.branchIds.forEach((id) =>
        queryParams.append("branchIds", id.toString())
      );
    }

    return apiClient.get(`/products?${queryParams.toString()}`);
  },

  getAll: (params?: ProductQueryParams) =>
    apiClient.get<{ total: number; data: Product[] }>("/products", params),

  getProduct: (id: number): Promise<Product> => {
    return apiClient.get(`/products/${id}`);
  },

  createProduct: (data: any): Promise<Product> => {
    return apiClient.post("/products", data);
  },

  updateProduct: (id: number, data: any): Promise<Product> => {
    return apiClient.put(`/products/${id}`, data);
  },

  bulkUpdateCargoType: (data: {
    productIds: number[];
    cargoType: "COLD" | "NORMAL";
  }): Promise<{ message: string; updated: number }> => {
    return apiClient.patch("/products/bulk-cargo-type", data);
  },

  deleteProduct: (id: number): Promise<void> => {
    return apiClient.delete(`/products/${id}`);
  },

  updateRetailPrice: (id: number, basePrice: number): Promise<Product> => {
    return apiClient.put(`/products/${id}`, { basePrice });
  },

  getInventoryLogs: async (
    productId: number,
    branchId?: number,
    page = 1,
    limit = 5
  ): Promise<{ data: InventoryLog[]; total: number }> => {
    const params = new URLSearchParams();
    if (branchId) params.append("branchId", branchId.toString());
    params.append("page", page.toString());
    params.append("limit", limit.toString());
    return apiClient.get(
      `/products/${productId}/inventory-logs?${params.toString()}`
    );
  },

  updateProductCondition: (
    productId: number,
    branchId: number,
    data: { damagedQuantity?: number; nearExpiryQuantity?: number }
  ): Promise<any> => {
    return apiClient.put(
      `/inventories/${productId}/${branchId}/condition`,
      data
    );
  },

  // Thẻ kho loại tồn (bucket): DAMAGED | NEAR_EXPIRY | PROMO — có tonCuoi.
  getConditionLogs: async (
    productId: number,
    bucket: string,
    branchId?: number,
    page = 1,
    limit = 15
  ): Promise<{ data: StockConditionLog[]; total: number }> => {
    const params = new URLSearchParams();
    params.append("bucket", bucket);
    if (branchId) params.append("branchId", branchId.toString());
    params.append("page", page.toString());
    params.append("limit", limit.toString());
    return apiClient.get(
      `/products/${productId}/condition-logs?${params.toString()}`
    );
  },

  // Tồn cận date theo từng lô (expiryDate).
  getNearExpiryLots: async (
    productId: number,
    branchId: number,
    posOnly = false
  ): Promise<{ data: NearExpiryLot[] }> => {
    const endpoint = posOnly
      ? `/products/pos-near-expiry-lots/${productId}`
      : `/products/${productId}/near-expiry-lots`;
    return apiClient.get(`${endpoint}?branchId=${branchId}`);
  },

  // Tồn tổng hợp: good + damaged + nearExpiry + promo = onHand.
  getConditionSummary: async (
    productId: number,
    branchId: number
  ): Promise<ConditionSummary> => {
    return apiClient.get(
      `/products/${productId}/condition-summary?branchId=${branchId}`
    );
  },

  /**
   * Tồn 3 bucket cho NHIỀU sản phẩm trong 1 chi nhánh, đọc TỪ SỔ CÁI
   * (StockConditionLog) chứ không đọc cache Inventory.
   * Dùng cho dropdown bán hàng: cache có thể trôi khỏi sổ cái vì một số module
   * cũ (trả hàng, trả NCC, trả ký gửi, kiểm KLB/KKM, sửa tình trạng thủ công)
   * còn ghi trực tiếp vào cột cache mà không ghi sổ.
   */
  getConditionSummaryBatch: async (
    productIds: number[],
    branchId: number,
    posOnly = false
  ): Promise<Record<number, BucketTotals>> => {
    if (!productIds.length) return {};
    const endpoint = posOnly
      ? "/products/pos-condition-summary-batch"
      : "/products/condition-summary-batch";
    return apiClient.get(
      `${endpoint}?productIds=${productIds.join(",")}&branchId=${branchId}`
    );
  },
};

export interface StockConditionLog {
  id: number;
  productId: number;
  productCode: string;
  productName: string;
  branchId: number;
  branchName: string;
  bucket: string;
  transactionType: string;
  refCode: string;
  refType: string;
  refId: number;
  quantity: number;
  expiryDate?: string | null;
  costPrice?: number;
  note?: string | null;
  transactionDate?: string;
  createdAt: string;
  createdByName?: string | null;
  tonCuoi?: number;
}

export interface NearExpiryLot {
  expiryDate: string | null;
  quantity: number;
}

export interface BucketTotals {
  damaged: number;
  nearExpiry: number;
  promo: number;
}

export interface ConditionSummary {
  productId: number;
  branchId: number;
  onHand: number;
  good: number;
  damaged: number;
  nearExpiry: number;
  promo: number;
}

export interface InventoryLog {
  id: number;
  productId: number;
  productCode: string;
  productName: string;
  branchId: number;
  branchName: string;
  transactionType: string;
  refCode: string;
  refType: string;
  refId: number;
  quantity: number;
  costPrice?: number;
  transactionPrice?: number | null;
  partnerId?: number | null;
  partnerName?: string | null;
  note?: string | null;
  createdAt: string;
  transactionDate?: string;
  createdByName?: string | null;
  /** Tồn cuối tại thời điểm giao dịch — backend tính (neo ngược từ onHand). */
  tonCuoi?: number;
}
