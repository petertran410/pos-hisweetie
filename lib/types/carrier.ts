/** Chành xe (nhà xe / chành vận chuyển hàng đi tỉnh) — /khach-hang/chanh-xe */
export type CarrierRegion = "SG" | "HN";
export type CarrierType = "xe_tai" | "xe_khach" | "xe_dong" | "xe_mat";

/**
 * Vùng của chi nhánh POS (giống backend branchRegion): theo mã chi nhánh (KHO_SG, KHO_HN_1, VP_HN…)
 * rồi tới tên. Chỉ chi nhánh có vùng mới chọn được cho chành; mã tự sinh CXSG / CXHN theo vùng.
 */
export function carrierRegion(branch: { code?: string | null; name: string }): CarrierRegion | null {
  const byCode = /(?:^|_)(SG|HN)(?:_|$)/i.exec(branch.code ?? "")?.[1];
  if (byCode) return byCode.toUpperCase() as CarrierRegion;
  if (/sài gòn|hồ chí minh|hcm/i.test(branch.name)) return "SG";
  if (/hà nội/i.test(branch.name)) return "HN";
  return null;
}
export const CARRIER_TYPE_LABEL: Record<CarrierType, string> = {
  xe_tai: "Xe tải",
  xe_khach: "Xe khách",
  xe_dong: "Xe đông",
  xe_mat: "Xe mát",
};

export interface Carrier {
  id: number;
  code: string;
  branchId: number;
  branch: { id: number; name: string };
  /** Dữ liệu nhập từ sheet cũ có thể thiếu loại / địa chỉ / SĐT */
  type: CarrierType | null;
  destinationArea: string;
  name: string;
  yard: string | null;
  pickupAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  destinationAddress: string | null;
  phone: string | null;
  cutoff: string | null;
  feeBanTai: number | null;
  feeTaiNho: number | null;
  feeTaiLon: number | null;
  feeXeMay: number | null;
  note: string | null;
  updatedAt: string;
}

export interface CarrierInput {
  code?: string;
  branchId: number;
  type: CarrierType;
  destinationArea: string;
  name: string;
  yard?: string;
  pickupAddress: string;
  destinationAddress?: string;
  phone: string;
  cutoff?: string;
  feeBanTai: number | null;
  feeTaiNho: number | null;
  feeTaiLon: number | null;
  feeXeMay: number | null;
  note?: string;
}

export interface CarrierListResult {
  data: Carrier[];
  total: number;
  page: number;
  pageSize: number;
  /** Đã cấu hình TRACKASIA_API_KEY ở backend (toạ độ tự sinh từ địa chỉ) */
  geocoding: { configured: boolean };
}

export type CarrierQuery = { search?: string; branchId?: number; type?: CarrierType | "none"; page: number; pageSize: number };
