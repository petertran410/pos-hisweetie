import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  inventoryApi,
  type InventoryByBranchItem,
} from "@/lib/api/inventory";

/**
 * Lấy tồn kho realtime theo (productIds, branchId) từ
 * `GET /api/inventories/pos-by-branch?branchId=X&productIds=...`
 * (bản cho màn Bán hàng: chỉ cần đăng nhập, không đòi quyền Kho, không giá vốn).
 *
 * Trả về map tồn kho thường và tồn khuyến mãi để tra cứu O(1) khi render.
 *
 * Cache key đã sort productIds + branchId nên đổi thứ tự id không tạo cache mới.
 * Hook sẽ tự refetch khi:
 *  - user reload trang (cache reset → fetch lại)
 *  - user đổi `selectedBranch` (key đổi → fetch lại)
 *  - thêm/xóa sản phẩm trong giỏ (productIds thay đổi → key đổi → fetch lại)
 */
export function useInventoryByBranch(
  productIds: number[],
  branchId?: number
): {
  inventoryMap: Map<number, number>;
  promoInventoryMap: Map<number, number>;
  damagedMap: Map<number, number>;
  nearExpiryMap: Map<number, number>;
  isLoading: boolean;
  data: InventoryByBranchItem[] | undefined;
} {
  const sortedKey = useMemo(
    () => [...productIds].sort((a, b) => a - b).join(","),
    [productIds]
  );

  const { data, isLoading } = useQuery({
    queryKey: ["inventory-by-branch", sortedKey, branchId ?? null],
    queryFn: () => inventoryApi.getPosByBranch(branchId!, productIds),
    enabled: productIds.length > 0 && !!branchId,
  });

  const inventoryMap = useMemo(() => {
    const m = new Map<number, number>();
    if (!data) return m;
    for (const item of data) {
      m.set(item.productId, Number(item.onHand) || 0);
    }
    return m;
  }, [data]);

  const promoInventoryMap = useMemo(() => {
    const m = new Map<number, number>();
    if (!data) return m;
    for (const item of data) {
      m.set(item.productId, Number(item.promoQuantity) || 0);
    }
    return m;
  }, [data]);

  // Tồn bục rách / cận date. Backend đã ghi đè 3 cột này trong response bằng số
  // tính từ SỔ CÁI StockConditionLog (xem inventories.service.getInventoryByBranch),
  // nên số ở đây luôn khớp tab "Thẻ kho loại tồn".
  const damagedMap = useMemo(() => {
    const m = new Map<number, number>();
    if (!data) return m;
    for (const item of data) {
      m.set(item.productId, Number(item.damagedQuantity) || 0);
    }
    return m;
  }, [data]);

  const nearExpiryMap = useMemo(() => {
    const m = new Map<number, number>();
    if (!data) return m;
    for (const item of data) {
      m.set(item.productId, Number(item.nearExpiryQuantity) || 0);
    }
    return m;
  }, [data]);

  return {
    inventoryMap,
    promoInventoryMap,
    damagedMap,
    nearExpiryMap,
    isLoading,
    data,
  };
}