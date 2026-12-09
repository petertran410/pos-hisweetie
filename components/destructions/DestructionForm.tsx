"use client";

import { useState, useEffect } from "react";
import { X, Search, Trash2 } from "lucide-react";
import { useBranches } from "@/lib/hooks/useBranches";
import { useConditionSummaryBatch, useProducts } from "@/lib/hooks/useProducts";
import {
  useCreateDestruction,
  useUpdateDestruction,
} from "@/lib/hooks/useDestructions";
import { useBranchStore } from "@/lib/store/branch";
import type { Destruction, DestructionDetail } from "@/lib/api/destructions";
import { productsApi, type Product } from "@/lib/api/products";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { NumericInput } from "@/components/ui/NumericInput";
import { NearExpiryLotSelect } from "@/components/pos/ItemConditionSelector";
import {
  ConditionQtyCell,
  NearExpiryLotLabel,
} from "@/components/pos/ConditionQtyCell";
import { usePermission } from "@/lib/hooks/usePermissions";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

// Phần hàng bục rách / cận date nằm TRONG SL hủy; phần còn lại là hàng
// thường. Mỗi loại là một ô số lượng trên dòng.
type SplitKey = "damaged" | "nearExpiry";
type QtySplit = Record<SplitKey, number>;
const EMPTY_SPLIT: QtySplit = { damaged: 0, nearExpiry: 0 };
const splitSum = (s: QtySplit) => s.damaged + s.nearExpiry;
const SPLIT_COLUMNS: { key: SplitKey; label: string }[] = [
  { key: "damaged", label: "Bục rách" },
  { key: "nearExpiry", label: "Cận date" },
];

function splitFromDetail(
  detail: DestructionDetail
): Pick<ProductItem, "split" | "soldExpiryDate"> {
  const split: QtySplit = {
    damaged: Number(detail.damagedQuantity || 0),
    nearExpiry: Number(detail.nearExpiryQuantity || 0),
  };
  return {
    split,
    soldExpiryDate:
      split.nearExpiry > 0 ? (detail.soldExpiryDate ?? null) : undefined,
  };
}

interface DestructionFormProps {
  destruction?: Destruction | null;
  onClose?: () => void;
}

interface ProductItem {
  productId: number;
  productCode: string;
  productName: string;
  unit?: string;
  quantity: number;
  price: number;
  totalValue: number;
  inventory: number;
  note?: string;
  /**
   * true khi BE đã bỏ giá vốn (user thiếu products:view_cost_price). Payload
   * không gửi price → BE tự lấy giá vốn hiện tại, tránh ghi giá trị hủy = 0.
   */
  priceUnknown?: boolean;
  // Phần bục rách / cận date trong SL hủy (xem QtySplit).
  split: QtySplit;
  // Lô NSX của phần cận date: undefined = chưa chọn, null = chưa xác định NSX.
  soldExpiryDate?: string | null;
}

export function DestructionForm({
  destruction,
  onClose,
}: DestructionFormProps) {
  const router = useRouter();
  const { selectedBranch } = useBranchStore();
  const { data: branches } = useBranches();
  const createDestruction = useCreateDestruction();
  const updateDestruction = useUpdateDestruction();
  // Thiếu quyền giá vốn → ẩn giá vốn / giá trị hủy trên màn hình.
  const canViewCostPrice = usePermission("products", "view_cost_price");

  const [branchId, setBranchId] = useState<number>(
    destruction?.branchId || selectedBranch?.id || 0
  );
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [note, setNote] = useState(destruction?.note || "");
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);

  const isCompleted = destruction?.status === 2;
  const isCancelled = destruction?.status === 4;
  const isFormDisabled = isCompleted || isCancelled;

  const { data: searchResults } = useProducts({
    search: searchQuery,
    limit: 20,
    branchId: branchId || undefined,
  });

  // Tồn bục rách / cận date tại kho — chỉ cần khi còn sửa phiếu.
  const { data: conditionSummary } = useConditionSummaryBatch(
    isFormDisabled ? [] : products.map((p) => p.productId),
    branchId || undefined,
    true
  );
  const availableOf = (productId: number): QtySplit => {
    const s = conditionSummary?.[productId];
    return {
      damaged: Number(s?.damaged || 0),
      nearExpiry: Number(s?.nearExpiry || 0),
    };
  };
  // Chỉ hiện cột loại nào đang có hàng — phiếu toàn hàng thường giữ bảng cũ.
  const visibleSplitColumns = SPLIT_COLUMNS.filter(({ key }) =>
    products.some(
      (p) =>
        p.split[key] > 0 ||
        (!isFormDisabled && availableOf(p.productId)[key] > 0)
    )
  );
  const hasSplitColumns = visibleSplitColumns.length > 0;

  useEffect(() => {
    if (destruction?.details && branchId) {
      const loadProductsWithInventory = async () => {
        const loadedProducts = await Promise.all(
          destruction.details.map(async (detail) => {
            try {
              const product = await productsApi.getProduct(detail.productId);
              const inventory = product.inventories?.find(
                (inv: any) => inv.branchId === branchId
              );

              return {
                productId: detail.productId,
                productCode: detail.productCode,
                productName: detail.productName,
                unit: product.unit || "",
                quantity: Number(detail.quantity),
                price: Number(detail.price),
                totalValue: Number(detail.totalValue),
                inventory: Number(inventory?.onHand || 0),
                note: detail.note,
                ...splitFromDetail(detail),
              };
            } catch (error) {
              console.error(
                `Error fetching product ${detail.productId}:`,
                error
              );
              return {
                productId: detail.productId,
                productCode: detail.productCode,
                productName: detail.productName,
                unit: "",
                quantity: Number(detail.quantity),
                price: Number(detail.price),
                totalValue: Number(detail.totalValue),
                inventory: 0,
                note: detail.note,
                ...splitFromDetail(detail),
              };
            }
          })
        );
        setProducts(loadedProducts);
      };

      loadProductsWithInventory();
    }
  }, [destruction, branchId]);

  const handleAddProduct = (product: Product) => {
    const existingProduct = products.find((p) => p.productId === product.id);
    if (existingProduct) {
      toast.error("Sản phẩm đã có trong danh sách");
      return;
    }

    const inventory = product.inventories?.find(
      (inv: any) => inv.branchId === branchId
    );

    if (!inventory) {
      toast.error(`Sản phẩm ${product.name} chưa tồn tại ở chi nhánh này`);
      return;
    }

    const newProduct: ProductItem = {
      productId: product.id,
      productCode: product.code,
      productName: product.name,
      unit: product.unit || "",
      quantity: 1,
      price: Number(inventory.cost || 0),
      totalValue: Number(inventory.cost || 0),
      inventory: Number(inventory.onHand || 0),
      // BE bỏ `cost` khi thiếu quyền → không gửi 0, để BE tự lấy giá vốn.
      priceUnknown: inventory.cost == null,
      split: EMPTY_SPLIT,
    };

    setProducts((prev) => [newProduct, ...prev]);
    setSearchQuery("");
    setShowSearchResults(false);
  };

  const handleRemoveProduct = (index: number) => {
    setProducts((prev) => prev.filter((_, i) => i !== index));
  };

  // Ô "SL hủy" là phần hàng THƯỜNG; SL hủy = thường + bục rách + cận date.
  const handleQuantityChange = (index: number, value: string) => {
    const normal = parseFloat(value) || 0;

    if (normal < 0) {
      toast.error("Số lượng không được nhỏ hơn 0");
      return;
    }

    const quantity = normal + splitSum(products[index].split);
    if (quantity > products[index].inventory) {
      toast.error(
        `Số lượng hủy không được lớn hơn tồn kho (${products[index].inventory})`
      );
      return;
    }

    setProducts((prev) =>
      prev.map((p, i) =>
        i === index ? { ...p, quantity, totalValue: quantity * p.price } : p
      )
    );
  };

  const handleSplitChange = (index: number, key: SplitKey, value: number) => {
    const current = products[index];
    if (!current) return;
    const split = { ...current.split, [key]: Math.max(0, value) };
    const quantity =
      current.quantity - splitSum(current.split) + splitSum(split);
    if (quantity > current.inventory) {
      toast.error(
        `Số lượng hủy không được lớn hơn tồn kho (${current.inventory})`
      );
      return;
    }
    setProducts((prev) =>
      prev.map((p, i) =>
        i === index
          ? {
              ...p,
              split,
              quantity,
              totalValue: quantity * p.price,
              soldExpiryDate:
                split.nearExpiry > 0 ? p.soldExpiryDate : undefined,
            }
          : p
      )
    );
  };

  const calculateTotalQuantity = () => {
    return products.reduce((sum, p) => sum + p.quantity, 0);
  };

  const calculateTotalValue = () => {
    return products.reduce((sum, p) => sum + p.totalValue, 0);
  };

  const handleSubmit = async (isDraft: boolean) => {
    if (!branchId) {
      toast.error("Vui lòng chọn chi nhánh");
      return;
    }

    if (products.length === 0) {
      toast.error("Vui lòng thêm ít nhất một sản phẩm");
      return;
    }

    const hasInvalidQuantity = products.some((p) => p.quantity <= 0);
    if (hasInvalidQuantity) {
      toast.error("Vui lòng nhập số lượng hợp lệ cho tất cả sản phẩm");
      return;
    }

    const missingLot = products.find(
      (p) => p.split.nearExpiry > 0 && p.soldExpiryDate === undefined
    );
    if (missingLot) {
      toast.error(
        `Vui lòng chọn lô NSX cho hàng cận date của ${missingLot.productCode} (có thể chọn Chưa xác định NSX)`
      );
      return;
    }

    const destructionData = {
      branchId,
      isDraft,
      note,
      destructionDetails: products.map((p) => ({
        productId: p.productId,
        productCode: p.productCode,
        productName: p.productName,
        quantity: p.quantity,
        price: p.priceUnknown ? undefined : p.price,
        damagedQuantity: p.split.damaged,
        nearExpiryQuantity: p.split.nearExpiry,
        soldExpiryDate:
          p.split.nearExpiry > 0 ? (p.soldExpiryDate ?? null) : null,
      })),
    };

    try {
      if (destruction?.id) {
        await updateDestruction.mutateAsync({
          id: destruction.id,
          data: { ...destructionData, status: isDraft ? 1 : 2 },
        });
      } else {
        await createDestruction.mutateAsync(destructionData);
      }

      router.push("/san-pham/xuat-huy");
    } catch (error: any) {
      toast.error(error?.message || "Có lỗi xảy ra");
    }
  };

  return (
    <div className="flex h-full border-t bg-gray-50 overflow-hidden">
      <div className="flex-1 flex flex-col overflow-y-auto bg-white w-[60%] m-4 border rounded-xl">
        <div className="border-b px-6 py-4 flex items-center justify-between bg-gray-50">
          <div>
            <h2 className="text-xl font-semibold">
              {destruction ? "Chi tiết phiếu xuất hủy" : "Tạo phiếu xuất hủy"}
            </h2>
            {destruction && (
              <p className="text-sm text-gray-600 mt-1">
                Mã phiếu: {destruction.code}
              </p>
            )}
          </div>
          <button
            onClick={() => (onClose ? onClose() : router.back())}
            className="text-gray-400 hover:text-gray-600 transition">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tìm hàng hóa theo mã hoặc tên
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder={
                  isFormDisabled
                    ? "Không thể thêm sản phẩm ở trạng thái này"
                    : "Tìm kiếm sản phẩm..."
                }
                value={searchQuery}
                onChange={(e) => {
                  if (isFormDisabled) return;
                  setSearchQuery(e.target.value);
                  setShowSearchResults(true);
                }}
                onFocus={() => !isFormDisabled && setShowSearchResults(true)}
                onBlur={() =>
                  setTimeout(() => setShowSearchResults(false), 200)
                }
                disabled={isFormDisabled}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 pl-10 focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            </div>

            {showSearchResults && searchQuery && searchResults?.data && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-80 overflow-y-auto z-50">
                {searchResults.data.length === 0 ? (
                  <div className="p-4 text-center text-gray-500">
                    Không tìm thấy sản phẩm
                  </div>
                ) : (
                  searchResults.data.map((product) => {
                    const inventory = product.inventories?.find(
                      (inv: any) => inv.branchId === branchId
                    );

                    return (
                      <div
                        key={product.id}
                        onClick={() => handleAddProduct(product)}
                        className="p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-gray-200 rounded flex-shrink-0">
                            {product.images?.[0] && (
                              <img
                                src={product.images[0].image}
                                alt={product.name}
                                className="w-full h-full object-cover rounded"
                              />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-gray-900 truncate">
                              {product.name}
                            </div>
                            <div className="text-sm text-gray-600">
                              {product.code}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              {canViewCostPrice && (
                                <>
                                  Giá:{" "}
                                  {formatCurrency(Number(inventory?.cost || 0))}{" "}
                                  •{" "}
                                </>
                              )}
                              Tồn:{" "}
                              {formatNumber(
                                Number(inventory?.onHand || 0),
                                "en-US",
                                { max: 3 }
                              )}{" "}
                              • Đặt NCC: 0 • Khách đặt: 0
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {products.length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                        STT
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                        Mã hàng
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                        Tên hàng
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                        ĐVT
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                        {hasSplitColumns ? "Hàng thường" : "SL hủy"}
                      </th>
                      {visibleSplitColumns.map((col) => (
                        <th
                          key={col.key}
                          className="px-3 py-3 text-center text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                          {col.label}
                        </th>
                      ))}
                      {hasSplitColumns && (
                        <th className="px-3 py-3 text-center text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                          Tổng SL
                        </th>
                      )}
                      {canViewCostPrice && (
                        <>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                            Giá vốn
                          </th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap">
                            Giá trị hủy
                          </th>
                        </>
                      )}
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-700 uppercase tracking-wider whitespace-nowrap"></th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {products.map((item, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                          {index + 1}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-brand font-medium">
                          {item.productCode}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900 min-w-[200px]">
                          {item.productName}
                          {item.note && (
                            <div className="text-xs text-gray-500 mt-1">
                              Ghi chú: {item.note}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-center text-gray-900">
                          Hộp
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <NumericInput
                            value={item.quantity - splitSum(item.split)}
                            onValueChange={(next) =>
                              handleQuantityChange(index, String(next))
                            }
                            formatWhileTyping
                            maxFractionDigits={3}
                            disabled={isFormDisabled}
                            className="w-20 px-2 py-1 border rounded text-center focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-100"
                          />
                        </td>
                        {visibleSplitColumns.map(({ key }) => (
                          <td key={key} className="px-3 py-5">
                            <ConditionQtyCell
                              value={item.split[key]}
                              editable={!isFormDisabled}
                              onChange={(next) =>
                                handleSplitChange(index, key, next)
                              }
                              limit={availableOf(item.productId)[key]}
                              limitLabel="còn"
                              warnOverLimit>
                              {key === "nearExpiry" &&
                                item.split.nearExpiry > 0 &&
                                (isFormDisabled ? (
                                  <NearExpiryLotLabel
                                    value={item.soldExpiryDate}
                                  />
                                ) : (
                                  <NearExpiryLotSelect
                                    productId={item.productId}
                                    branchId={branchId || undefined}
                                    value={item.soldExpiryDate}
                                    onChange={(lot) =>
                                      setProducts((prev) =>
                                        prev.map((p, i) =>
                                          i === index
                                            ? { ...p, soldExpiryDate: lot }
                                            : p
                                        )
                                      )
                                    }
                                    posOnly
                                    lotPriorityVerb="hủy"
                                    usePortal
                                  />
                                ))}
                            </ConditionQtyCell>
                          </td>
                        ))}
                        {hasSplitColumns && (
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-center font-semibold text-gray-900">
                            {formatNumber(item.quantity, "en-US", { max: 3 })}
                          </td>
                        )}
                        {canViewCostPrice && (
                          <>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-900">
                              {formatCurrency(item.price)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-medium text-gray-900">
                              {formatCurrency(item.totalValue)}
                            </td>
                          </>
                        )}
                        <td className="px-4 py-3 whitespace-nowrap text-center">
                          {!isFormDisabled && (
                            <button
                              onClick={() => handleRemoveProduct(index)}
                              className="p-1 hover:bg-gray-200 rounded"
                              title="Xóa">
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="w-96 border m-4 rounded-xl overflow-y-auto custom-sidebar-scroll p-4 space-y-6 bg-white shadow-xl">
        <div className="p-6 space-y-6">
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Mã xuất hủy
            </label>
            <input
              type="text"
              value={destruction?.code || "Mã phiếu tự động"}
              disabled
              className="w-full px-3 py-2 border rounded bg-gray-50 text-gray-600"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Trạng thái
            </label>
            <div className="px-3 py-2 border rounded bg-gray-50">
              <span className="text-sm text-gray-600">Phiếu tạm</span>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-2">
              {canViewCostPrice ? "Tổng giá trị hủy" : "Tổng số lượng hủy"}
            </label>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <input
                  type="text"
                  value={formatNumber(calculateTotalQuantity(), "en-US", {
                    max: 3,
                  })}
                  disabled
                  className="flex-1 px-3 py-2 border rounded bg-gray-50 text-right"
                />
              </div>
              {canViewCostPrice && (
                <div className="flex justify-between items-center">
                  <input
                    type="text"
                    value={formatCurrency(calculateTotalValue())}
                    disabled
                    className="flex-1 px-3 py-2 border rounded bg-brand-soft text-right text-brand font-semibold"
                  />
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Kho <span className="text-red-500">*</span>
            </label>
            <select
              value={branchId}
              onChange={(e) => {
                if (!destruction) {
                  setBranchId(Number(e.target.value));
                  setProducts([]);
                }
              }}
              disabled={!!destruction || isFormDisabled}
              className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-100 disabled:cursor-not-allowed">
              <option value="">Chọn chi nhánh</option>
              {branches?.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">Ghi chú</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 1000))}
              maxLength={1000}
              disabled={isFormDisabled}
              rows={4}
              className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-100 resize-none"
              placeholder="Nhập ghi chú..."
            />
          </div>

          {!isFormDisabled && (
            <div className="space-y-2">
              <button
                onClick={() => handleSubmit(true)}
                disabled={
                  createDestruction.isPending || updateDestruction.isPending
                }
                className="w-full px-4 py-2.5 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                <span>💾</span>
                <span>Lưu tạm</span>
              </button>

              <button
                onClick={() => handleSubmit(false)}
                disabled={
                  createDestruction.isPending || updateDestruction.isPending
                }
                className="w-full px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                <span>✓</span>
                <span>Hoàn thành</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
