"use client";

import { useAuthStore } from "@/lib/store/auth";

/**
 * Quản lý phiên đăng nhập phía trình duyệt.
 *
 * - Access token (15 phút) CHỈ nằm trong bộ nhớ (zustand không persist).
 * - Refresh token nằm trong cookie HttpOnly do backend set (JS không đọc được),
 *   chỉ gửi tới /api/auth/*. Mỗi lần làm mới, backend cấp refresh token mới.
 *
 * File này cố ý không import lib/config/api.ts để tránh vòng import.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const REFRESH_LOCK = "hs-auth-refresh";
const AUTH_CHANNEL = "hs-auth";
/** Làm mới trước khi hết hạn khoảng này. */
const REFRESH_AHEAD_MS = 60_000;
/** Lỗi mạng / 5xx: thử lại sau khoảng này. */
const RETRY_MS = 15_000;
/** 429 mà không đọc được `Retry-After`. */
const RATE_LIMIT_RETRY_MS = 60_000;
const RATE_LIMIT_RETRY_MAX_MS = 120_000;
/** Lệch ngẫu nhiên để nhiều tab không cùng gọi lại đúng 1 lúc. */
const RETRY_JITTER_MS = 3_000;

/**
 * - `ok`: đã có access token mới.
 * - `ended`: máy chủ xác nhận phiên không còn hiệu lực (401/403) → đã đăng xuất.
 * - `unavailable`: chưa làm mới được (429, 5xx, lỗi mạng). Phiên VẪN CÒN, đã hẹn
 *   thử lại — nơi gọi KHÔNG được đăng xuất người dùng.
 */
export type RefreshResult = "ok" | "ended" | "unavailable";

let inflight: Promise<RefreshResult> | null = null;
/** Bị 429: không gọi lại máy chủ trước mốc này. */
let blockedUntil = 0;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let channel: BroadcastChannel | null = null;

type SessionEndReason = "logout" | "revoked" | "expired";

const getChannel = () => {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
    return null;
  }
  channel ??= new BroadcastChannel(AUTH_CHANNEL);
  return channel;
};

/** Lưu access token mới vào bộ nhớ + hẹn giờ làm mới chủ động. */
export function applyAccessToken(accessToken: string, expiresIn: number) {
  const expiresAt = Date.now() + expiresIn * 1000;
  useAuthStore.getState().setAccessToken(accessToken, expiresAt);
  scheduleRefresh(expiresAt);
}

function scheduleRefresh(expiresAt: number) {
  if (refreshTimer) clearTimeout(refreshTimer);
  const delay = Math.max(5_000, expiresAt - Date.now() - REFRESH_AHEAD_MS);
  refreshTimer = setTimeout(() => {
    void refreshAccessToken();
  }, delay);
}

/**
 * Kết thúc phiên ở tab này (và báo các tab khác), chuyển về trang đăng nhập.
 */
export function endSession(
  message?: string,
  reason: SessionEndReason = "expired",
) {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = null;
  useAuthStore.getState().clearAuth();
  if (typeof window === "undefined") return;
  if (message) sessionStorage.setItem("auth-error", message);
  getChannel()?.postMessage({ type: "logout", reason, message });
  if (!window.location.pathname.startsWith("/login")) {
    window.location.href = "/login";
  }
}

/** Hẹn gọi lại /auth/refresh sau `ms` (phiên giữ nguyên). */
const retryIn = (ms: number) =>
  scheduleRefresh(Date.now() + REFRESH_AHEAD_MS + ms);

/** Thời gian chờ máy chủ yêu cầu khi 429 (giây trong `Retry-After`). */
const rateLimitDelay = (res: Response) => {
  const seconds = Number(res.headers.get("Retry-After"));
  const ms = seconds > 0 ? seconds * 1000 : RATE_LIMIT_RETRY_MS;
  return (
    Math.min(ms, RATE_LIMIT_RETRY_MAX_MS) + Math.random() * RETRY_JITTER_MS
  );
};

/** Như `refreshSession`, chỉ cần biết đã có token mới hay chưa. */
export const refreshAccessToken = async (): Promise<boolean> =>
  (await refreshSession()) === "ok";

/**
 * Xin access token mới bằng refresh token (cookie). Chỉ 1 request cùng lúc
 * trong tab và giữa các tab (Web Locks). Chỉ đăng xuất khi máy chủ trả 401/403.
 */
export function refreshSession(): Promise<RefreshResult> {
  if (inflight) return inflight;

  const run = async (): Promise<RefreshResult> => {
    // Đang trong thời gian chờ của 429 → không gọi thêm, chỉ bảo đảm đã hẹn.
    const wait = blockedUntil - Date.now();
    if (wait > 0) {
      retryIn(wait);
      return "unavailable";
    }

    let res: Response;
    try {
      res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Mạng chập chờn.
      retryIn(RETRY_MS);
      return "unavailable";
    }

    if (res.ok) {
      let data: { accessToken: string; expiresIn: number };
      try {
        data = await res.json();
      } catch {
        // Đứt mạng giữa chừng khi đang đọc phản hồi.
        retryIn(RETRY_MS);
        return "unavailable";
      }
      blockedUntil = 0;
      applyAccessToken(data.accessToken, data.expiresIn);
      return "ok";
    }

    if (res.status === 401 || res.status === 403) {
      const body = await res.json().catch(() => ({}));
      const message =
        typeof body?.message === "string"
          ? body.message
          : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
      endSession(message, "expired");
      return "ended";
    }

    if (res.status === 429) {
      const delay = rateLimitDelay(res);
      blockedUntil = Date.now() + delay;
      retryIn(delay);
      return "unavailable";
    }

    // 5xx: giữ phiên, thử lại sau.
    retryIn(RETRY_MS);
    return "unavailable";
  };

  inflight = (async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.locks?.request) {
        return await navigator.locks.request(REFRESH_LOCK, run);
      }
      return await run();
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/**
 * Gọi khi mở trang: đảm bảo có access token trong bộ nhớ.
 * Trả true nếu đã có phiên hợp lệ.
 */
let ensuring: Promise<boolean> | null = null;

export function ensureAccessToken(): Promise<boolean> {
  if (ensuring) return ensuring;
  ensuring = (async () => {
    const { token, tokenExpiresAt } = useAuthStore.getState();
    if (token && tokenExpiresAt && tokenExpiresAt - Date.now() > 5_000) {
      return true;
    }
    return refreshAccessToken();
  })().finally(() => {
    ensuring = null;
  });
  return ensuring;
}

export const LOGOUT_FAILED_MESSAGE =
  "Chưa đăng xuất được trên máy chủ. Thiết bị này vẫn đang đăng nhập, vui lòng thử lại.";

/**
 * Đăng xuất: chỉ xóa phiên ở trình duyệt (mọi tab) khi máy chủ xác nhận đã thu
 * hồi refresh token — cookie HttpOnly chỉ máy chủ mới vô hiệu hóa được. Máy chủ
 * trả 200 cả khi phiên đã hết hạn. Trả false nếu chưa thu hồi được: thiết bị
 * vẫn đang đăng nhập, phiên ở trình duyệt giữ nguyên.
 */
export async function logout(): Promise<boolean> {
  const attempts = 3;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
        signal: controller.signal,
      });
      if (res.ok) {
        endSession(undefined, "logout");
        return true;
      }
    } catch {
      // Mạng lỗi / quá thời gian: thử lại.
    } finally {
      clearTimeout(timer);
    }
    if (attempt < attempts - 1) {
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  return false;
}

let listenersInstalled = false;

/** Đồng bộ giữa các tab + làm mới khi tab/điện thoại mở lại. Gọi 1 lần. */
export function installSessionListeners() {
  if (listenersInstalled || typeof window === "undefined") return;
  listenersInstalled = true;

  getChannel()?.addEventListener("message", (event: MessageEvent) => {
    if (event.data?.type !== "logout") return;
    if (refreshTimer) clearTimeout(refreshTimer);
    useAuthStore.getState().clearAuth();
    if (event.data.message) {
      sessionStorage.setItem("auth-error", event.data.message);
    }
    if (!window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const { isAuthenticated, tokenExpiresAt } = useAuthStore.getState();
    if (!isAuthenticated) return;
    if (!tokenExpiresAt || tokenExpiresAt - Date.now() < REFRESH_AHEAD_MS) {
      void refreshAccessToken();
    }
  });
}
