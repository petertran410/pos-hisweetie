"use client";

import { useEffect, useState } from "react";
import { Laptop, Link2, Loader2, Search, Smartphone, UserRound } from "lucide-react";
import { TablePagination } from "@/components/shared/TablePagination";
import { useSaloLinks } from "@/lib/hooks/useSaloLinks";
import type { SaloLinkRow } from "@/lib/api/salo-links";

/** dd/mm/yyyy HH:MM theo giờ máy người xem. */
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const END_REASON: Record<string, string> = {
  logout: "Ngắt kết nối trên Salo",
  remote_logout: "Bị đăng xuất từ xa",
  expired: "Hết hạn",
  permission: "Đổi quyền, cần kết nối lại",
  password: "Đổi mật khẩu",
  disabled: "Tài khoản bị khoá",
  replaced: "Đã kết nối lại",
  reuse: "Thu hồi vì nghi lộ phiên",
};

const APP_LABEL: Record<string, string> = { "salo-rs": "Salo-rs", salo: "Salo", salo2: "Salo2" };

function Status({ session }: { session: SaloLinkRow["session"] }) {
  if (!session)
    return <span className="text-xs text-gray-400">Không còn phiên</span>;
  if (session.active)
    return (
      <span className="inline-flex flex-col">
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 ring-1 ring-green-200">
          <span className="h-1.5 w-1.5 rounded-full bg-green-500" aria-hidden />
          Đang kết nối
        </span>
        <span className="mt-0.5 text-xs text-gray-500">
          Dùng gần nhất {dateTime(session.lastUsedAt)}
        </span>
      </span>
    );
  return (
    <span className="inline-flex flex-col">
      <span className="inline-flex w-fit items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 ring-1 ring-gray-200">
        Đã ngắt
      </span>
      <span className="mt-0.5 text-xs text-gray-500">
        {END_REASON[session.reason ?? ""] ?? session.reason}
        {session.endedAt ? ` · ${dateTime(session.endedAt)}` : ""}
      </span>
    </span>
  );
}

/**
 * Lịch sử liên kết: tài khoản Zalo đăng nhập trên Salo ↔ tài khoản POS đã kết nối, trên máy nào, bản Salo nào, còn kết
 * nối không. Phiên Salo cũ (trước khi Salo báo tài khoản Zalo) hiện "Chưa rõ" ở cột Zalo.
 */
export function SaloLinksPanel() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  // Đổi từ khoá / số dòng mỗi trang → về trang 1 (đặt trong callback, không trong thân effect)
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isFetching, error } = useSaloLinks({
    search: debounced || undefined,
    page,
    pageSize,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-lg border bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b p-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold">
            <Link2 className="h-4 w-4 text-brand" aria-hidden />
            Lịch sử liên kết Salo ↔ POS
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Tài khoản Zalo đăng nhập trên Salo đã kết nối với tài khoản POS nào, trên máy nào.
            {data && (
              <span className="tabular-nums">
                {" "}
                · {data.summary.zaloAccounts} tài khoản Zalo · {data.summary.posUsers} tài khoản POS ·{" "}
                {data.summary.active} đang kết nối
              </span>
            )}
          </p>
        </div>
        <label className="relative ml-auto w-72 max-w-full">
          <span className="sr-only">Tìm liên kết</span>
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tài khoản POS, tên / ID Zalo"
            className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {error ? (
          <div className="p-8 text-center text-sm text-red-600">{(error as Error).message}</div>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin text-brand" /> Đang tải…
          </div>
        ) : !data?.rows.length ? (
          <div className="p-10 text-center text-sm text-gray-500">
            {debounced ? "Không có liên kết nào khớp." : "Chưa có máy nào kết nối Salo với POS."}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50 text-left text-xs text-gray-500 whitespace-nowrap">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Tài khoản Zalo</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Tài khoản POS</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Ứng dụng · máy</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Liên kết lần đầu</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Thấy gần nhất</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Kết nối POS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.rows.map((r) => (
                <tr key={r.key} className="align-top hover:bg-gray-50/70">
                  <td className="px-4 py-2.5">
                    {r.zaloUserId ? (
                      <div className="flex items-start gap-2">
                        <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900">{r.zaloName || "Không tên"}</p>
                          <p className="text-xs tabular-nums text-gray-500">ID {r.zaloUserId}</p>
                        </div>
                      </div>
                    ) : (
                      <span
                        className="text-xs text-gray-400"
                        title="Bản app này chưa báo tài khoản Zalo đang đăng nhập — cập nhật app để thấy">
                        Chưa rõ (bản app cũ)
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    {r.user ? (
                      <div className="flex items-start gap-2">
                        <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                        <div className="min-w-0">
                          <p className="text-gray-900">{r.user.name}</p>
                          {r.user.email && <p className="text-xs text-gray-500">{r.user.email}</p>}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">Tài khoản đã xoá</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-start gap-2">
                      <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                      <div className="min-w-0">
                        <p className="whitespace-nowrap text-gray-900">
                          {APP_LABEL[r.app] ?? r.app}
                          {r.appVersion && <span className="text-gray-500"> {r.appVersion}</span>}
                        </p>
                        <p className="whitespace-nowrap text-xs text-gray-500" title="6 ký tự cuối mã máy">
                          {r.os ? `${r.os} · ` : ""}máy …{r.device}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-gray-700">
                    {dateTime(r.firstSeenAt)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-gray-700">
                    {dateTime(r.lastSeenAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    <Status session={r.session} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!!data?.total && (
        <TablePagination
          page={page}
          total={data.total}
          limit={pageSize}
          onPageChange={setPage}
          onLimitChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          unit="liên kết"
          loading={isFetching}
        />
      )}
    </div>
  );
}
