import { apiClient } from "@/lib/config/api";
import type {
  PublicApiClientInput,
  PublicApiClientItem,
  PublicApiClientWithSecret,
  PublicApiLogItem,
  PublicApiLogsQuery,
  PublicApiMeta,
  PublicApiUsage,
  PublicApiWebhookDelivery,
  PublicApiWebhookItem,
} from "@/lib/types/public-api";

export type {
  PublicApiClientItem,
  PublicApiClientWithSecret,
} from "@/lib/types/public-api";

const base = "/public-api/clients";

export const publicApiClientsApi = {
  meta: () => apiClient.get<{ data: PublicApiMeta }>(`${base}/meta`),

  getAll: () =>
    apiClient.get<{ total: number; data: PublicApiClientItem[] }>(base),

  create: (data: PublicApiClientInput & { name: string }) =>
    apiClient.post<{ data: PublicApiClientWithSecret }>(base, data),

  update: (id: string, data: PublicApiClientInput) =>
    apiClient.patch<{ data: PublicApiClientItem }>(`${base}/${id}`, data),

  rotateSecret: (id: string) =>
    apiClient.post<{ data: PublicApiClientWithSecret }>(
      `${base}/${id}/rotate-secret`,
      {}
    ),

  activate: (id: string) =>
    apiClient.post<{ data: PublicApiClientItem }>(`${base}/${id}/activate`, {}),

  deactivate: (id: string) =>
    apiClient.post<{ data: PublicApiClientItem }>(`${base}/${id}/deactivate`, {}),

  usage: (id: string, days: number) =>
    apiClient.get<{ data: PublicApiUsage }>(`${base}/${id}/usage`, { days }),

  logs: (id: string, query: PublicApiLogsQuery) =>
    apiClient.get<{
      total: number;
      page: number;
      pageSize: number;
      data: PublicApiLogItem[];
    }>(`${base}/${id}/logs`, query),

  webhooks: (id: string) =>
    apiClient.get<{ total: number; data: PublicApiWebhookItem[] }>(
      `${base}/${id}/webhooks`
    ),

  webhookDeliveries: (id: string, webhookId: string, before?: string) =>
    apiClient.get<{
      pageSize: number;
      hasMore: boolean;
      nextBefore: string | null;
      data: PublicApiWebhookDelivery[];
    }>(`${base}/${id}/webhooks/${webhookId}/deliveries`, {
      pageSize: 20,
      before,
    }),

  pauseWebhook: (id: string, webhookId: string) =>
    apiClient.post(`${base}/${id}/webhooks/${webhookId}/pause`, {}),

  resumeWebhook: (id: string, webhookId: string) =>
    apiClient.post(`${base}/${id}/webhooks/${webhookId}/resume`, {}),

  removeWebhook: (id: string, webhookId: string) =>
    apiClient.delete(`${base}/${id}/webhooks/${webhookId}`),
};
