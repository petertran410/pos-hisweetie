export interface PublicApiClientItem {
  id: string;
  name: string;
  description: string | null;
  clientId: string;
  isActive: boolean;
  accessTokenTtl: number;
  tokenVersion: number;
  scopes: string[];
  /** Rỗng = mọi chi nhánh. */
  allowedBranchIds: number[];
  /** Rỗng = mọi IP. */
  ipAllowlist: string[];
  rateLimitPerHour: number;
  /** Null = user mặc định của hệ thống. */
  actingUserId: number | null;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
  webhookCount?: number;
  failingWebhookCount?: number;
}

/** Chỉ có ở phản hồi tạo mới và cấp lại secret — không bao giờ có trong danh sách. */
export interface PublicApiClientWithSecret extends PublicApiClientItem {
  clientSecret: string;
}

export interface PublicApiClientInput {
  name?: string;
  description?: string;
  accessTokenTtl?: number;
  scopes?: string[];
  allowedBranchIds?: number[];
  ipAllowlist?: string[];
  rateLimitPerHour?: number;
  actingUserId?: number | null;
}

export interface PublicApiMeta {
  /** `group`: "pos" (dữ liệu bán hàng) | "smax" (Smax / Chat). */
  resources: { resource: string; label: string; scope: string; group?: string }[];
  specialScopes: { scope: string; label: string }[];
  presets: { key: string; label: string; description: string; scopes: string[] }[];
  defaults: { accessTokenTtl: number; rateLimitPerHour: number; actingUserId: number };
}

export interface PublicApiUsage {
  days: number;
  totals: { calls: number; errors: number; p95Ms: number | null; lastHourCalls: number };
  daily: { date: string; calls: number; errors: number; avgMs: number | null }[];
  byStatus: { statusCode: number; calls: number }[];
  topPaths: { method: string; path: string; calls: number; errors: number; avgMs: number | null }[];
}

export interface PublicApiLogItem {
  id: string;
  method: string;
  path: string;
  query: Record<string, unknown> | null;
  statusCode: number;
  ipAddress: string | null;
  requestId: string | null;
  durationMs: number | null;
  userAgent: string | null;
  createdAt: string;
}

export interface PublicApiLogsQuery {
  page: number;
  pageSize: number;
  method?: string;
  status?: string;
  path?: string;
}

export type PublicApiWebhookStatus = "active" | "failing" | "paused" | "inactive";

export interface PublicApiWebhookItem {
  id: string;
  resource: string;
  url: string;
  events: string[];
  description: string | null;
  isActive: boolean;
  status: PublicApiWebhookStatus;
  cursorAt: string | null;
  lastStatus: number | null;
  lastError: string | null;
  lastSuccessAt: string | null;
  failureCount: number;
  nextAttemptAt: string | null;
  pausedAt: string | null;
  pausedReason: string | null;
  createdAt: string;
}

export interface PublicApiWebhookDelivery {
  id: string;
  eventId: string | null;
  eventType: string | null;
  attempt: number;
  statusCode: number | null;
  success: boolean;
  errorMessage: string | null;
  createdAt: string;
}
