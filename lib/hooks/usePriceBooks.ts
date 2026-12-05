import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { priceBooksApi } from "@/lib/api/price-books";
import { API_URL } from "@/lib/config/api";
import { useAuthStore } from "@/lib/store/auth";
import { useBranchStore } from "@/lib/store/branch";
import { toast } from "react-hot-toast";

export function useExportPriceBooks() {
  const [isExporting, setIsExporting] = useState(false);

  const exportToFile = async (filters: {
    priceBookIds: number[];
    search?: string;
    categoryIds?: string;
    branchId?: number;
    parentNames?: string[];
    middleNames?: string[];
    childNames?: string[];
    tradeMarkIds?: number[];
    stockStatus?: string;
  }) => {
    setIsExporting(true);
    try {
      const url = new URL(`${API_URL}/price-books/export`);
      Object.entries(filters).forEach(([key, value]) => {
        if (value === undefined || value === null || value === "") return;
        if (Array.isArray(value)) {
          // Lặp key (giống apiClient.get) — tên danh mục có thể chứa dấu phẩy.
          value.forEach((v) => url.searchParams.append(key, String(v)));
          return;
        }
        url.searchParams.append(key, String(value));
      });

      const token = useAuthStore.getState().token;
      const selectedBranch = useBranchStore.getState().selectedBranch;
      const response = await fetch(url.toString(), {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(selectedBranch?.id
            ? { "X-Branch-Id": String(selectedBranch.id) }
            : {}),
        },
      });

      if (!response.ok) {
        throw new Error((await response.text()) || "Lỗi khi xuất dữ liệu");
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filename =
        disposition.match(/filename=([^;]+)/)?.[1].trim() ??
        `BangGia_${Date.now()}.xlsx`;
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
      toast.success("Xuất file thành công");
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Lỗi khi xuất dữ liệu"
      );
    } finally {
      setIsExporting(false);
    }
  };

  return { exportToFile, isExporting };
}
export function usePriceBooks(params?: {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  branchId?: number;
}) {
  return useQuery({
    queryKey: ["price-books", params],
    queryFn: () => priceBooksApi.getPriceBooks(params),
  });
}

export function usePriceBook(id: number | null) {
  return useQuery({
    queryKey: ["price-book", id],
    queryFn: () => priceBooksApi.getPriceBook(id!),
    enabled: !!id,
  });
}

// Phạm vi khách của bảng giá đổi → tìm khách và danh sách bảng giá ở POS
// phải lấy lại, không dùng kết quả cũ trong cache.
function invalidatePriceBookScope(
  queryClient: ReturnType<typeof useQueryClient>
) {
  queryClient.invalidateQueries({ queryKey: ["applicable-price-books"] });
  queryClient.invalidateQueries({ queryKey: ["customers-search"] });
}

export function useCreatePriceBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: priceBooksApi.createPriceBook,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["price-books"] });
      invalidatePriceBookScope(queryClient);
      toast.success("Tạo bảng giá thành công");
    },
    onError: () => {
      toast.error("Tạo bảng giá thất bại");
    },
  });
}

export function useUpdatePriceBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      priceBooksApi.updatePriceBook(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["price-books"] });
      queryClient.invalidateQueries({ queryKey: ["price-book"] });
      invalidatePriceBookScope(queryClient);
      toast.success("Cập nhật bảng giá thành công");
    },
    onError: () => {
      toast.error("Cập nhật bảng giá thất bại");
    },
  });
}

export function useDeletePriceBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: priceBooksApi.deletePriceBook,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["price-books"] });
      invalidatePriceBookScope(queryClient);
      toast.success("Xóa bảng giá thành công");
    },
    onError: () => {
      toast.error("Xóa bảng giá thất bại");
    },
  });
}

export function useApplicablePriceBooks(params: {
  branchId?: number;
  customerId?: number;
  userId?: number;
  date?: string;
  anyCustomer?: boolean;
}) {
  return useQuery({
    queryKey: ["applicable-price-books", params],
    queryFn: () => priceBooksApi.getApplicablePriceBooks(params),
    enabled: !!(params.branchId || params.customerId || params.userId),
  });
}

export function useProductPrice(params: {
  productId: number;
  branchId?: number;
  customerId?: number;
  userId?: number;
}) {
  return useQuery({
    queryKey: ["product-price", params],
    queryFn: () => priceBooksApi.getPriceForProduct(params),
    enabled: !!params.productId,
  });
}

export function usePriceBookProducts(
  priceBookId: number | null,
  search?: string
) {
  return useQuery({
    queryKey: ["price-book-products", priceBookId, search],
    queryFn: () => priceBooksApi.getProductsByPriceBook(priceBookId!, search),
    enabled: !!priceBookId,
  });
}

export function useAddProductsToPriceBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      priceBookId,
      products,
    }: {
      priceBookId: number;
      products: { productId: number; price: number }[];
    }) => priceBooksApi.addProductsToPriceBook(priceBookId, products),

    onMutate: async ({ priceBookId, products }) => {
      await queryClient.cancelQueries({ queryKey: ["products-with-prices"] });

      const previousData = queryClient.getQueriesData({
        queryKey: ["products-with-prices"],
      });

      queryClient.setQueriesData<any>(
        { queryKey: ["products-with-prices"] },
        (old: any) => {
          if (!old || !Array.isArray(old)) return old;
          return old.map((product: any) => {
            const newPrice = products.find((p) => p.productId === product.id);
            if (newPrice) {
              return {
                ...product,
                prices: {
                  ...product.prices,
                  [priceBookId]: newPrice.price,
                },
              };
            }
            return product;
          });
        }
      );

      return { previousData };
    },

    onError: (err, variables, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
      toast.error("Thêm sản phẩm thất bại");
    },

    onSuccess: () => {
      toast.success("Thêm sản phẩm thành công");
    },

    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ["products-with-prices"],
      });
      queryClient.invalidateQueries({ queryKey: ["price-book-products"] });
      queryClient.invalidateQueries({ queryKey: ["price-book"] });
    },
  });
}

export function useRemoveProductsFromPriceBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      priceBookId,
      productIds,
    }: {
      priceBookId: number;
      productIds: number[];
    }) => priceBooksApi.removeProductsFromPriceBook(priceBookId, productIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["price-book-products"] });
      queryClient.invalidateQueries({ queryKey: ["price-book"] });
      toast.success("Xóa sản phẩm thành công");
    },
    onError: () => {
      toast.error("Xóa sản phẩm thất bại");
    },
  });
}

export function useUpdateProductPrice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      priceBookId,
      productId,
      price,
    }: {
      priceBookId: number;
      productId: number;
      price: number;
    }) => priceBooksApi.updateProductPrice(priceBookId, productId, price),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["price-book-products"] });
      queryClient.invalidateQueries({ queryKey: ["price-book"] });
      queryClient.invalidateQueries({ queryKey: ["products-with-prices"] });
      toast.success("Cập nhật giá thành công");
    },
    onError: () => {
      toast.error("Cập nhật giá thất bại");
    },
  });
}

export function useProductsWithPrices(params: {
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
}) {
  return useQuery({
    queryKey: ["products-with-prices", params],
    queryFn: () => priceBooksApi.getProductsWithPrices(params),
    enabled: params.priceBookIds.length > 0,
  });
}
