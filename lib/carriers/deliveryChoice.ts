import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/config/api";

/** Chành gắn với khách (GET /customers/:id/carriers, chi tiết khách, đơn / hoá đơn) */
export interface CarrierBrief {
  id: number;
  code: string;
  name: string;
  destinationArea: string | null;
  yard: string | null;
  pickupAddress: string | null;
  phone?: string | null;
  branchId: number;
}

export interface CustomerCarrierLink extends CarrierBrief {
  /** Chành mặc định ★ */
  isDefault: boolean;
}

export type DeliveryMode = "direct" | "carrier";

/**
 * Lựa chọn giao hàng trên đơn / hoá đơn. mode null = chưa chọn (chứng từ trước khi có tính năng);
 * `forCustomerId` = khách đã tính mặc định cho lựa chọn này (đổi khách → tính lại).
 */
export interface DeliveryChoice {
  mode: DeliveryMode | null;
  carrierId: number | null;
  /** Chành đang chọn (hiển thị khi chành không còn gắn với khách) */
  carrier?: CarrierBrief | null;
  forCustomerId: number | null;
}

export const EMPTY_DELIVERY_CHOICE: DeliveryChoice = {
  mode: null,
  carrierId: null,
  carrier: null,
  forCustomerId: null,
};

/** Chành tóm tắt 1 dòng: tên · bến bãi · địa chỉ nhận hàng */
export const carrierLine = (c: Pick<CarrierBrief, "name" | "yard" | "pickupAddress">) =>
  [c.name, c.yard, c.pickupAddress].filter(Boolean).join(" · ");

/** Chành của khách thuộc chi nhánh chứng từ (★ trước, rồi theo thứ tự gắn) */
export const carriersInBranch = (links: CustomerCarrierLink[], branchId: number | null | undefined) =>
  links.filter((l) => branchId == null || l.branchId === branchId);

/**
 * Mặc định khi chọn khách (khớp backend defaultCarrierFor): 0 chành cùng chi nhánh → giao trực tiếp; có → chành ★
 * (★ khác chi nhánh → chành cùng chi nhánh đầu tiên).
 */
export function defaultDeliveryChoice(
  links: CustomerCarrierLink[],
  branchId: number | null | undefined,
  customerId: number | null,
): DeliveryChoice {
  const same = carriersInBranch(links, branchId);
  const pick = same.find((l) => l.isDefault) ?? same[0];
  return pick
    ? { mode: "carrier", carrierId: pick.id, carrier: pick, forCustomerId: customerId }
    : { mode: "direct", carrierId: null, carrier: null, forCustomerId: customerId };
}

/** Lựa chọn đã lưu trên đơn / hoá đơn (sửa chứng từ, hoá đơn tạo từ đơn kế thừa) */
export function deliveryChoiceFromDoc(doc: {
  customerId?: number | null;
  deliveryMode?: string | null;
  deliveryCarrierId?: number | null;
  deliveryCarrier?: CarrierBrief | null;
}): DeliveryChoice {
  const mode = doc.deliveryMode === "carrier" || doc.deliveryMode === "direct" ? doc.deliveryMode : null;
  return {
    mode,
    carrierId: mode === "carrier" ? (doc.deliveryCarrierId ?? null) : null,
    carrier: mode === "carrier" ? (doc.deliveryCarrier ?? null) : null,
    forCustomerId: doc.customerId ?? null,
  };
}

/**
 * Lựa chọn giao cho hoá đơn tạo từ đơn: kế thừa đơn; đơn cũ chưa có lựa chọn → để trống `forCustomerId` cho ô
 * "Giao hàng" tự tính mặc định theo khách (chành ★ cùng chi nhánh / giao trực tiếp)
 */
export const invoiceChoiceFromOrder = (choice: DeliveryChoice | undefined): DeliveryChoice =>
  choice?.mode ? choice : EMPTY_DELIVERY_CHOICE;

/** Phần gửi API khi lưu đơn / hoá đơn */
export const deliveryChoicePayload = (c: DeliveryChoice | undefined) =>
  c ? { deliveryMode: c.mode, deliveryCarrierId: c.mode === "carrier" ? c.carrierId : null } : {};

/** Mô tả lựa chọn giao trên chi tiết chứng từ; null = chứng từ chưa có lựa chọn */
export function deliveryChoiceText(doc: {
  deliveryMode?: string | null;
  deliveryCarrier?: CarrierBrief | null;
}): string | null {
  if (doc.deliveryMode === "direct") return "Giao trực tiếp tới địa chỉ nhận hàng";
  if (doc.deliveryMode === "carrier")
    return doc.deliveryCarrier ? `Giao chành: ${carrierLine(doc.deliveryCarrier)}` : "Giao chành (chành đã bị xoá)";
  return null;
}

// ── Danh sách chành của khách (form khách hàng) ─────────────────────────────

/** Thêm chành: chành đầu tiên là mặc định */
export function addCarrierLink<T extends { id: number; isDefault: boolean }>(links: T[], c: Omit<T, "isDefault">): T[] {
  if (links.some((l) => l.id === c.id)) return links;
  return [...links, { ...c, isDefault: links.length === 0 } as T];
}

/** Gỡ chành: gỡ chành ★ thì ★ chuyển sang chành còn lại đầu tiên */
export function removeCarrierLink<T extends { id: number; isDefault: boolean }>(links: T[], id: number): T[] {
  const rest = links.filter((l) => l.id !== id);
  if (rest.length && !rest.some((l) => l.isDefault)) rest[0] = { ...rest[0], isDefault: true };
  return rest;
}

export const setDefaultCarrier = <T extends { id: number; isDefault: boolean }>(links: T[], id: number): T[] =>
  links.map((l) => ({ ...l, isDefault: l.id === id }));

export function useCustomerCarriers(customerId: number | null | undefined) {
  return useQuery({
    queryKey: ["customers", "carriers", customerId],
    queryFn: () => apiClient.get<CustomerCarrierLink[]>(`/customers/${customerId}/carriers`),
    enabled: !!customerId,
    staleTime: 30_000,
  });
}
