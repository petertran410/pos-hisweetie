import type { CarrierBrief, DeliveryMode } from "@/lib/carriers/deliveryChoice";
import type { ColdCargoWarning } from "./cold-cargo-warning";

export interface PackingLoading extends ColdCargoWarning {
  id: number;
  code: string;
  branchId: number;
  loadingById: number;
  vehicleId?: number | null;
  numberOfPackages: number;
  note?: string;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  cancelledAt?: string | null;
  cancelledById?: number | null;
  cancelledBy?: {
    id: number;
    name: string;
  } | null;
  branch?: {
    id: number;
    name: string;
  };
  creator?: {
    id: number;
    name: string;
  };
  loadingBy?: {
    id: number;
    name: string;
  };
  vehicle?: {
    id: number;
    plate: string;
    vehicleType: string;
  } | null;
  invoices?: PackingLoadingInvoice[];
  images?: PackingLoadingImage[];
}

export interface PackingLoadingInvoice {
  id: number;
  packingLoadingId: number;
  /** Dòng phiếu ký gửi → null (1 phiếu loading gồm được cả hóa đơn lẫn ký gửi) */
  invoiceId: number | null;
  consignmentId?: number | null;
  /** Số kiện của chứng từ này (phiếu trước 04/12/2026 để trống) */
  numberOfPackages?: number | null;
  /** Chứng từ đã có báo đơn giao hàng → không sửa số kiện (chi tiết phiếu) */
  hasDeliverySlip?: boolean;
  consignment?: {
    id: number;
    code: string;
    customerId: number | null;
    consignDate: string | null;
    grandTotal: number;
    deliveryMode?: DeliveryMode | null;
    deliveryCarrier?: CarrierBrief | null;
    customer?: { id: number; name: string; contactNumber?: string } | null;
  } | null;
  invoice?: {
    id: number;
    code: string;
    customerId: number;
    purchaseDate: string;
    grandTotal: number;
    deliveryMode?: DeliveryMode | null;
    deliveryCarrier?: CarrierBrief | null;
    customer?: {
      id: number;
      name: string;
      contactNumber?: string;
    };
  };
}

export interface PackingLoadingImage {
  id: number;
  packingLoadingId: number;
  imageUrl: string;
}
