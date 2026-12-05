import { apiClient } from "@/lib/config/api";

export interface PriceBook {
  id: number;
  name: string;
  isActive: boolean;
  isGlobal: boolean;
  startDate?: string;
  endDate?: string;
  allowNonListedProducts: boolean;
  warnNonListedProducts: boolean;
  priority: number;
  forAllCusGroup: boolean;
  forAllCustomer: boolean;
  forAllUser: boolean;
  createdAt: string;
  updatedAt: string;
  priceBookDetails?: PriceBookDetail[];
  priceBookBranches?: PriceBookBranch[];
  priceBookCustomerGroups?: PriceBookCustomerGroup[];
  priceBookCustomers?: PriceBookCustomer[];
  priceBookUsers?: PriceBookUser[];
}

export interface PriceBookDetail {
  id: number;
  priceBookId: number;
  productId: number;
  price: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  product?: {
    id: number;
    code: string;
    name: string;
    retailPrice: number;
    stockQuantity: number;
    unit?: string;
    images?: { id: number; image: string }[];
  };
}

export interface PriceBookBranch {
  id: number;
  priceBookId: number;
  branchId: number;
  branchName: string;
  branch?: {
    id: number;
    name: string;
  };
}

export interface PriceBookCustomerGroup {
  id: number;
  priceBookId: number;
  customerGroupId: number;
  customerGroupName: string;
  customerGroup?: {
    id: number;
    name: string;
  };
}

export interface PriceBookCustomer {
  id: number;
  priceBookId: number;
  customerId: number;
  customerName: string;
  customer?: {
    id: number;
    name: string;
    code?: string;
  };
}

export interface PriceBookUser {
  id: number;
  priceBookId: number;
  userId: number;
  userName: string;
  user?: {
    id: number;
    name: string;
  };
}

export interface PriceBooksResponse {
  data: PriceBook[];
  total: number;
  page: number;
  limit: number;
}

export interface ProductPriceInfo {
  priceBookId: number | null;
  priceBookName: string | null;
  price: number;
  allowNonListedProducts: boolean;
  warnNonListedProducts: boolean;
  originalPrice: number;
}

export interface ProductWithPrices {
  id: number;
  code: string;
  name: string;
  basePrice: number;
  stockQuantity: number;
  unit?: string;
  prices: Record<number, number>;
  inventories?: { onHand: number; cost: number; branchId: number }[];
}

export const priceBooksApi = {
  getPriceBooks: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
    branchId?: number;
  }): Promise<PriceBooksResponse> => {
    return apiClient.get("/price-books", params);
  },

  getPriceBook: (id: number): Promise<PriceBook> => {
    return apiClient.get(`/price-books/${id}`);
  },

  createPriceBook: (data: any): Promise<PriceBook> => {
    return apiClient.post("/price-books", data);
  },

  updatePriceBook: (id: number, data: any): Promise<PriceBook> => {
    return apiClient.put(`/price-books/${id}`, data);
  },

  deletePriceBook: (id: number): Promise<void> => {
    return apiClient.delete(`/price-books/${id}`);
  },

  getApplicablePriceBooks: (params: {
    branchId?: number;
    customerId?: number;
    userId?: number;
    date?: string;
    // true → liệt kê mọi bảng giá chọn được, bỏ qua phạm vi khách hàng
    anyCustomer?: boolean;
  }): Promise<PriceBook[]> => {
    return apiClient.get("/price-books/applicable", params);
  },

  // POS: ghi Lịch sử khi chuyển khách sang bảng giá khách không thuộc
  // (0 hoặc bỏ trống = Bảng giá chung).
  logCustomerSwitch: (data: {
    customerId: number;
    fromPriceBookId?: number;
    toPriceBookId?: number;
    branchId?: number;
  }): Promise<{ success: boolean }> => {
    return apiClient.post("/price-books/customer-switch-log", data);
  },

  getPriceForProduct: (params: {
    productId: number;
    branchId?: number;
    customerId?: number;
    userId?: number;
    priceBookId?: number;
  }): Promise<ProductPriceInfo> => {
    return apiClient.get("/price-books/product-price", params);
  },

  getProductsByPriceBook: (
    priceBookId: number,
    search?: string
  ): Promise<PriceBookDetail[]> => {
    return apiClient.get(`/price-books/${priceBookId}/products`, { search });
  },

  addProductsToPriceBook: (
    priceBookId: number,
    products: { productId: number; price: number }[]
  ): Promise<PriceBook> => {
    return apiClient.post(`/price-books/${priceBookId}/products`, {
      products,
    });
  },

  removeProductsFromPriceBook: (
    priceBookId: number,
    productIds: number[]
  ): Promise<PriceBook> => {
    return apiClient.delete(`/price-books/${priceBookId}/products`, {
      productIds,
    });
  },

  updateProductPrice: (
    priceBookId: number,
    productId: number,
    price: number
  ): Promise<PriceBook> => {
    return apiClient.put(`/price-books/${priceBookId}/products/${productId}`, {
      price,
    });
  },

  getProductsWithPrices: (params: {
    priceBookIds: number[];
    search?: string;
    categoryIds?: string;
    branchId?: number;
    page?: number;
    limit?: number;
    parentNames?: string[];
    middleNames?: string[];
    childNames?: string[];
    tradeMarkIds?: number[];
    stockStatus?: string;
  }): Promise<{
    data: ProductWithPrices[];
    total: number;
    page: number;
    limit: number;
  }> => {
    return apiClient.get("/price-books/products-with-prices", {
      priceBookIds: params.priceBookIds.join(","),
      search: params.search,
      categoryIds: params.categoryIds,
      branchId: params.branchId,
      page: params.page,
      limit: params.limit,
      parentNames: params.parentNames,
      middleNames: params.middleNames,
      childNames: params.childNames,
      tradeMarkIds: params.tradeMarkIds,
      stockStatus: params.stockStatus,
    });
  },
};
