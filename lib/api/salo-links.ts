import { apiClient } from "@/lib/config/api";

/** Lịch sử liên kết tài khoản Zalo trên Salo ↔ tài khoản POS (`/salo/links`, quyền salo:manage). */
export type SaloLinkRow = {
  /** `link-<id>`: Salo đã báo tài khoản Zalo; `session-<id>`: phiên Salo cũ, chưa rõ Zalo. */
  key: string;
  user: { id: number; name: string; email: string | null } | null;
  zaloUserId: string | null;
  zaloName: string | null;
  /** salo-rs | salo */
  app: string;
  appVersion: string | null;
  os: string | null;
  /** 6 ký tự cuối mã máy */
  device: string;
  firstSeenAt: string;
  lastSeenAt: string;
  session: {
    active: boolean;
    lastUsedAt: string;
    endedAt: string | null;
    reason: string | null;
  } | null;
};

export type SaloLinkList = {
  total: number;
  page: number;
  pageSize: number;
  summary: { zaloAccounts: number; posUsers: number; active: number };
  rows: SaloLinkRow[];
};

export type SaloLinksQuery = { search?: string; page?: number; pageSize?: number };

export const saloLinksApi = {
  list: (q: SaloLinksQuery): Promise<SaloLinkList> => apiClient.get("/salo/links", q),
};
