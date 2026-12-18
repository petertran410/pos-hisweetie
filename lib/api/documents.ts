import { apiClient } from "@/lib/config/api";
import type { ColdCargoItem } from "@/lib/types/cold-cargo-warning";
import type { InvoicePaymentNote } from "@/lib/types/invoice";
import type { ActiveDeliveryBooking } from "@/lib/api/invoices";

export interface ScannedDocument {
  kind: "invoice" | "consignment";
  id: number;
  code: string;
  branchId: number;
  grandTotal: number;
  purchaseDate?: string | null;
  customer?: { id: number; name: string } | null;
  hasColdItems?: boolean;
  coldItemCount?: number;
  coldItems?: ColdCargoItem[];
  paymentNote?: InvoicePaymentNote | null;
  /** Chỉ khi quét để đặt xe: tin đặt xe còn hiệu lực của hóa đơn (null = chưa đặt xe). */
  deliveryBooking?: ActiveDeliveryBooking | null;
}

/** Quét QR để báo đơn (3 loại phiếu) hoặc để chọn hóa đơn đặt xe giao hàng. */
export type ScanPurpose =
  | "packing-slip"
  | "packing-hang"
  | "packing-loading"
  | "delivery-booking";

export const documentsApi = {
  resolveScan: (payload: string, packingType: ScanPurpose): Promise<ScannedDocument> =>
    packingType === "delivery-booking"
      ? apiClient.post("/invoices/delivery-booking/scan-resolve", { payload })
      : apiClient.post("/invoices/scan-resolve", { payload, packingType }),
};
