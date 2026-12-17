import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { publicApiClientsApi } from "@/lib/api/publicApiClients";
import type {
  PublicApiClientInput,
  PublicApiLogsQuery,
} from "@/lib/types/public-api";

const KEY = ["publicApiClients"] as const;

export function usePublicApiClients() {
  return useQuery({ queryKey: KEY, queryFn: publicApiClientsApi.getAll });
}

/** Danh mục scope + bộ gợi ý: không đổi trong phiên làm việc. */
export function usePublicApiMeta() {
  return useQuery({
    queryKey: [...KEY, "meta"],
    queryFn: publicApiClientsApi.meta,
    staleTime: Infinity,
  });
}

export function usePublicApiUsage(id: string, days: number) {
  return useQuery({
    queryKey: [...KEY, id, "usage", days],
    queryFn: () => publicApiClientsApi.usage(id, days),
    placeholderData: keepPreviousData,
  });
}

export function usePublicApiLogs(id: string, query: PublicApiLogsQuery) {
  return useQuery({
    queryKey: [...KEY, id, "logs", query],
    queryFn: () => publicApiClientsApi.logs(id, query),
    placeholderData: keepPreviousData,
  });
}

export function usePublicApiWebhooks(id: string) {
  return useQuery({
    queryKey: [...KEY, id, "webhooks"],
    queryFn: () => publicApiClientsApi.webhooks(id),
  });
}

export function usePublicApiWebhookDeliveries(id: string, webhookId: string) {
  return useInfiniteQuery({
    queryKey: [...KEY, id, "webhooks", webhookId, "deliveries"],
    queryFn: ({ pageParam }) =>
      publicApiClientsApi.webhookDeliveries(id, webhookId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
  });
}

function useRefreshOnSuccess<T, R>(
  mutationFn: (input: T) => Promise<R>,
  message: string
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast.success(message);
    },
    onError: (error: Error) => toast.error(error?.message || "Thao tác thất bại"),
  });
}

export function useCreatePublicApiClient() {
  return useRefreshOnSuccess(
    (data: PublicApiClientInput & { name: string }) =>
      publicApiClientsApi.create(data),
    "Đã tạo OAuth client"
  );
}

export function useUpdatePublicApiClient() {
  return useRefreshOnSuccess(
    ({ id, ...data }: PublicApiClientInput & { id: string }) =>
      publicApiClientsApi.update(id, data),
    "Đã lưu cấu hình client"
  );
}

export function useRotatePublicApiSecret() {
  return useRefreshOnSuccess(
    publicApiClientsApi.rotateSecret,
    "Đã cấp Client Secret mới"
  );
}

export function useSetPublicApiClientActive() {
  return useRefreshOnSuccess(
    ({ id, isActive }: { id: string; isActive: boolean }) =>
      isActive
        ? publicApiClientsApi.activate(id)
        : publicApiClientsApi.deactivate(id),
    "Đã cập nhật trạng thái OAuth client"
  );
}

type WebhookAction = "pause" | "resume" | "remove";

export function usePublicApiWebhookAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      webhookId,
      action,
    }: {
      id: string;
      webhookId: string;
      action: WebhookAction;
    }) =>
      action === "pause"
        ? publicApiClientsApi.pauseWebhook(id, webhookId)
        : action === "resume"
          ? publicApiClientsApi.resumeWebhook(id, webhookId)
          : publicApiClientsApi.removeWebhook(id, webhookId),
    onSuccess: (_data, { action }) => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast.success(
        action === "pause"
          ? "Đã tạm dừng webhook"
          : action === "resume"
            ? "Đã bật lại webhook, gửi lại trong vòng 1 phút"
            : "Đã xoá webhook"
      );
    },
    onError: (error: Error) => toast.error(error?.message || "Thao tác thất bại"),
  });
}
