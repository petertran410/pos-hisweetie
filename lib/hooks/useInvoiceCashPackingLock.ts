import { useQuery } from "@tanstack/react-query";
import { invoicesApi } from "@/lib/api/invoices";

/**
 * Hóa đơn có phiếu giao hàng thu tiền mặt chưa hủy → khóa "Xử lý hóa đơn" /
 * đổi trạng thái / hủy (trừ Admin). Hỏi qua `/invoices/:id/cash-packing-lock`
 * nên chỉ cần quyền xem hóa đơn, không cần quyền Giao hàng.
 * Key nằm dưới "packing-slips" để thêm / sửa / hủy phiếu giao hàng làm mới luôn.
 */
export function useInvoiceCashPackingLock(invoiceId: number) {
  return useQuery({
    queryKey: ["packing-slips", "invoice-cash-lock", invoiceId],
    queryFn: () => invoicesApi.getCashPackingLock(invoiceId),
    enabled: invoiceId > 0,
    staleTime: 30_000,
    select: (response) => response.locked === true,
  });
}
