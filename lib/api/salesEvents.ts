import { apiClient } from "@/lib/config/api";
import type {
  ActiveSalesEvent,
  SalesEvent,
  SalesEventInput,
  SalesEventInvoiceOption,
  SalesEventStockRow,
  SalesEventTransferOption,
} from "@/lib/types/sales-event";

export const salesEventsApi = {
  getAll: () => apiClient.get<SalesEvent[]>("/sales-events"),

  getTransferOptions: (branchId: number) =>
    apiClient.get<SalesEventTransferOption[]>("/sales-events/transfer-options", {
      branchId,
    }),

  getInvoiceOptions: (search: string) =>
    apiClient.get<SalesEventInvoiceOption[]>("/sales-events/invoice-options", {
      search,
    }),

  getActive: (customerId: number, branchId: number) =>
    apiClient.get<ActiveSalesEvent | null>("/sales-events/active", {
      customerId,
      branchId,
    }),

  getStock: (
    id: number,
    opts?: { excludeOrderId?: number; excludeInvoiceId?: number },
  ) =>
    apiClient.get<SalesEventStockRow[]>(`/sales-events/${id}/stock`, opts),

  create: (data: SalesEventInput) => apiClient.post("/sales-events", data),

  update: (id: number, data: Partial<SalesEventInput>) =>
    apiClient.put(`/sales-events/${id}`, data),

  remove: (id: number) => apiClient.delete(`/sales-events/${id}`),
};
