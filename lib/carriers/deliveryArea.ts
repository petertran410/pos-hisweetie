import type { CustomerAddress } from "@/lib/types/customer";
import { getDefaultAddress } from "@/lib/utils/customer-address";

/**
 * Khu vực giao tận nơi của kho (khớp backend vehicle-tracking/planning/area.ts):
 * Kho Sài Gòn → TP.HCM cũ, Kho Hà Nội → Hà Nội (địa giới trước sáp nhập 2025). Ngoài khu vực → nên giao qua chành.
 */
export type BranchRegion = "SG" | "HN";

/** Vùng của chi nhánh theo mã (KHO_SG, VP_HN…) hoặc tên — khớp backend branchRegion */
export function branchRegion(branch?: { code?: string | null; name?: string | null } | null): BranchRegion | null {
  if (!branch) return null;
  const byCode = /(?:^|_)(SG|HN)(?:_|$)/i.exec(branch.code ?? "")?.[1];
  if (byCode) return byCode.toUpperCase() as BranchRegion;
  if (/sài gòn|hồ chí minh|hcm/i.test(branch.name ?? "")) return "SG";
  if (/hà nội/i.test(branch.name ?? "")) return "HN";
  return null;
}

/** Khung toạ độ TP.HCM cũ / Hà Nội [latMin, latMax, lngMin, lngMax] — chép từ backend CORE_BOXES */
const CORE_BOXES: Record<BranchRegion, [number, number, number, number]> = {
  SG: [10.35, 10.95, 106.35, 106.98],
  HN: [20.55, 21.4, 105.28, 106.03],
};

const REGION_CITY_NAMES: Record<BranchRegion, Set<string>> = {
  SG: new Set(["ho chi minh", "hcm", "sai gon"]),
  HN: new Set(["ha noi"]),
};

/** Bỏ dấu, chữ thường, bỏ tiền tố "Thành phố" / "TP." / "Tỉnh" — khớp backend normalizeCityName */
function normalizeCityName(name: string | null | undefined): string {
  return (name ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[.,\-_/]/g, " ")
    .replace(/^\s*(thanh pho|tp|tinh)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Tỉnh / toạ độ của địa chỉ nhận hàng */
export interface DeliveryArea {
  /** Tỉnh trước sáp nhập */
  cityName?: string | null;
  /** Tỉnh sau sáp nhập */
  newCityName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

/**
 * Địa chỉ nhận hàng nằm ngoài khu vực giao tận nơi của kho. Ưu tiên tỉnh cũ; thiếu thì tỉnh mới khác
 * TP.HCM / Hà Nội (TP.HCM cũ, Hà Nội đều nằm trọn trong tỉnh mới cùng tên) hoặc toạ độ; không đủ dữ kiện
 * hoặc chi nhánh không thuộc vùng nào → false (không cảnh báo).
 */
export function outsideBranchArea(region: BranchRegion | null, a: DeliveryArea | null | undefined): boolean {
  if (!region || !a) return false;
  const names = REGION_CITY_NAMES[region];
  if (a.cityName?.trim()) return !names.has(normalizeCityName(a.cityName));
  if (a.newCityName?.trim() && !names.has(normalizeCityName(a.newCityName))) return true;
  if (a.latitude == null || a.longitude == null) return false;
  const [latMin, latMax, lngMin, lngMax] = CORE_BOXES[region];
  return !(a.latitude >= latMin && a.latitude <= latMax && a.longitude >= lngMin && a.longitude <= lngMax);
}

/**
 * Tỉnh của địa chỉ nhận hàng đang dùng trên chứng từ: địa chỉ khách đang chọn, chưa chọn thì địa chỉ mặc định
 * (chỉ khi khớp tỉnh đang hiển thị — sửa chứng từ cũ có thể giao tới địa chỉ khác), không thì tỉnh đang hiển thị.
 */
export function deliveryAreaOf(
  addresses: CustomerAddress[] | null | undefined,
  selectedAddressId: number | null | undefined,
  locationName: string | null | undefined,
): DeliveryArea | null {
  const picked = selectedAddressId != null ? addresses?.find((a) => a.id === selectedAddressId) : null;
  const def = picked ? null : getDefaultAddress(addresses ?? undefined);
  const addr =
    picked ?? (def && (!locationName || (def.newCityName || def.cityName || "") === locationName) ? def : null);
  if (addr) return addr;
  return locationName ? { newCityName: locationName } : null;
}
