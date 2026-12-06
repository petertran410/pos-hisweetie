"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { apiClient } from "@/lib/config/api";
import { useAuthStore } from "@/lib/store/auth";
import { useBranchStore } from "@/lib/store/branch";
import "@/app/dashboard.css";

/**
 * "Kết nối Olaz": app Olaz trên máy này mở trang này trong trình duyệt đang
 * đăng nhập POS. Bấm "Cho phép" → backend cấp mã một lần (PKCE) → trình duyệt
 * chuyển mã về cổng tạm 127.0.0.1 của app; app tự đổi mã lấy phiên riêng.
 * Chưa đăng nhập → ProtectedRoute đưa qua /login rồi quay lại đây.
 */

// Trùng luật backend (MobileHandoffService): chỉ cổng loopback của app.
const LOOPBACK_REDIRECT = /^http:\/\/127\.0\.0\.1:(\d{4,5})\/callback$/;
const CODE_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
const STATE = /^[A-Za-z0-9_-]{16,128}$/;

function isLoopback(uri: string): boolean {
  const port = Number(LOOPBACK_REDIRECT.exec(uri)?.[1]);
  return Number.isInteger(port) && port >= 1024 && port <= 65535;
}

function backToApp(redirect: string, params: Record<string, string>) {
  const url = new URL(redirect);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  window.location.replace(url.toString());
}

function ConnectOlaz() {
  const searchParams = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const branch = useBranchStore((s) => s.selectedBranch);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const redirect = searchParams.get("redirect_uri") ?? "";
  const challenge = searchParams.get("code_challenge") ?? "";
  const state = searchParams.get("state") ?? "";
  const valid = isLoopback(redirect) && CODE_CHALLENGE.test(challenge) && STATE.test(state);

  const allow = async () => {
    setBusy(true);
    setError(null);
    try {
      const { code } = await apiClient.post<{ code: string }>("/auth/mobile/handoff", {
        codeChallenge: challenge,
        codeChallengeMethod: "S256",
        redirectUri: redirect,
      });
      setDone(true);
      backToApp(redirect, {
        code,
        state,
        ...(branch?.id ? { branch_id: String(branch.id) } : {}),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không kết nối được. Vui lòng thử lại.");
      setBusy(false);
    }
  };

  const deny = () => backToApp(redirect, { error: "access_denied", state });

  return (
    <div className="dt-dash min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full p-8 bg-white rounded-lg shadow-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">Kết nối Olaz</h1>
          <p className="text-sm text-gray-600">Ứng dụng Olaz trên máy tính này muốn dùng tài khoản POS của bạn.</p>
        </div>

        {!valid ? (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            Liên kết kết nối không hợp lệ. Hãy bấm lại &quot;Kết nối POS&quot; trong Olaz.
          </div>
        ) : done ? (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
            Đã kết nối. Bạn có thể quay lại Olaz và đóng tab này.
          </div>
        ) : (
          <>
            <dl className="rounded-lg border border-gray-200 divide-y divide-gray-200 text-sm">
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-gray-500">Tài khoản</dt>
                <dd className="font-medium text-gray-900 text-right">
                  {user?.name}
                  {user?.email ? <span className="block text-xs font-normal text-gray-500">{user.email}</span> : null}
                </dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-gray-500">Chi nhánh</dt>
                <dd className="font-medium text-gray-900 text-right">{branch?.name ?? "Chọn sau trong Olaz"}</dd>
              </div>
            </dl>
            <p className="text-xs text-gray-500">
              Olaz sẽ có phiên đăng nhập riêng trên máy này, dùng quyền của tài khoản trên. Đăng xuất POS ở trình
              duyệt không đăng xuất Olaz, và ngược lại.
            </p>
            {error ? (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
            ) : null}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={deny}
                disabled={busy}
                className="flex-1 py-2 px-4 rounded-md border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                Từ chối
              </button>
              <button
                type="button"
                onClick={allow}
                disabled={busy}
                className="flex-1 py-2 px-4 rounded-md bg-brand text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
                {busy ? "Đang kết nối…" : "Cho phép"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function ConnectOlazPage() {
  return (
    <Suspense fallback={null}>
      <ProtectedRoute>
        <ConnectOlaz />
      </ProtectedRoute>
    </Suspense>
  );
}
