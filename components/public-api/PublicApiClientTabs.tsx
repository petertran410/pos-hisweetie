"use client";

import { Fragment, useMemo, useState } from "react";
import { Loader2, Pause, Play, Trash2 } from "lucide-react";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { TablePagination } from "@/components/shared/TablePagination";
import { useBranches } from "@/lib/hooks/useBranches";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import {
  usePublicApiLogs,
  usePublicApiMeta,
  usePublicApiUsage,
  usePublicApiWebhookAction,
  usePublicApiWebhookDeliveries,
  usePublicApiWebhooks,
} from "@/lib/hooks/usePublicApiClients";
import { formatNumber } from "@/lib/utils";
import type {
  PublicApiClientItem,
  PublicApiWebhookItem,
  PublicApiWebhookStatus,
} from "@/lib/types/public-api";

const th =
  "px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase whitespace-nowrap";
const td = "px-3 py-2 text-gray-700";

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(value));
}

function statusBadge(code: number | null) {
  if (code == null) return "bg-gray-100 text-gray-600";
  if (code < 300) return "bg-green-100 text-green-700";
  if (code < 500) return "bg-amber-100 text-amber-700";
  return "bg-red-100 text-red-700";
}

function Loading() {
  return (
    <div className="py-6 text-center text-sm text-gray-500">
      <Loader2 className="inline h-4 w-4 animate-spin" /> Đang tải...
    </div>
  );
}

// ── Quyền truy cập ──────────────────────────────────────────────────────────

export function PublicApiAccessTab({ client }: { client: PublicApiClientItem }) {
  const { data: meta } = usePublicApiMeta();
  const { data: branches } = useBranches();
  const { data: users } = useUsersForFilter();
  const granted = new Set(client.scopes);

  const branchNames = client.allowedBranchIds.length
    ? client.allowedBranchIds
        .map((id) => (branches || []).find((b) => b.id === id)?.name ?? `#${id}`)
        .join(", ")
    : "Tất cả chi nhánh";
  const actingUserId = client.actingUserId ?? meta?.data.defaults.actingUserId;
  const actingUser = users?.find((u) => u.id === actingUserId)?.name ?? `#${actingUserId ?? "—"}`;

  const readable = meta?.data.resources.filter((r) => granted.has(r.scope)) ?? [];
  const special = meta?.data.specialScopes.filter((s) => granted.has(s.scope)) ?? [];

  const rows: [string, string][] = [
    ["Chi nhánh được phép", branchNames],
    ["Nhân viên đứng tên", `${actingUser}${client.actingUserId ? "" : " (mặc định)"}`],
    ["IP được phép", client.ipAllowlist.length ? client.ipAllowlist.join(", ") : "Mọi IP"],
    ["Hạn mức", `${formatNumber(client.rateLimitPerHour)} request/giờ`],
    ["Thời hạn token", `${formatNumber(Math.round(client.accessTokenTtl / 60))} phút`],
    ["Gọi API gần nhất", formatDateTime(client.lastUsedAt)],
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-sm">
          {rows.map(([label, value]) => (
            <Fragment key={label}>
              <dt className="text-gray-500">{label}</dt>
              <dd className="text-gray-900 break-words">{value}</dd>
            </Fragment>
          ))}
        </dl>
        {!client.scopes.length && (
          <p className="text-sm px-3 py-2 rounded bg-amber-100 text-amber-700">
            Client chưa có quyền nào — mọi lời gọi (trừ lấy token) sẽ bị từ chối 403.
          </p>
        )}
      </div>
      <div className="space-y-3 text-sm">
        <div>
          <div className="font-medium text-gray-700 mb-1">
            Đọc dữ liệu ({readable.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {readable.length ? (
              readable.map((r) => (
                <span key={r.scope} className="px-2 py-0.5 rounded text-xs font-medium bg-brand-soft text-brand-dark">
                  {r.label}
                </span>
              ))
            ) : (
              <span className="text-gray-400">Không có</span>
            )}
          </div>
        </div>
        <div>
          <div className="font-medium text-gray-700 mb-1">
            Ghi dữ liệu & quyền đặc biệt ({special.length})
          </div>
          {special.length ? (
            <ul className="space-y-0.5">
              {special.map((s) => (
                <li key={s.scope}>
                  <code className="text-xs text-gray-500">{s.scope}</code> — {s.label}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-gray-400">Không có</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Webhook ────────────────────────────────────────────────────────────────

const WEBHOOK_STATUS: Record<PublicApiWebhookStatus, { label: string; cls: string }> = {
  active: { label: "Đang chạy", cls: "bg-green-100 text-green-700" },
  failing: { label: "Đang lỗi", cls: "bg-amber-100 text-amber-700" },
  paused: { label: "Tạm dừng", cls: "bg-red-100 text-red-700" },
  inactive: { label: "Đã tắt", cls: "bg-gray-100 text-gray-600" },
};

function WebhookDeliveries({ clientId, webhookId }: { clientId: string; webhookId: string }) {
  const deliveries = usePublicApiWebhookDeliveries(clientId, webhookId);
  const rows = deliveries.data?.pages.flatMap((p) => p.data) ?? [];
  if (deliveries.isLoading) return <Loading />;
  if (!rows.length)
    return <div className="py-4 text-center text-sm text-gray-400">Chưa gửi lần nào</div>;
  return (
    <div className="space-y-2">
      <table className="w-full text-sm bg-white border rounded-lg">
        <thead className="bg-gray-50">
          <tr>
            <th className={th}>Thời gian</th>
            <th className={th}>Sự kiện</th>
            <th className={th}>Lần</th>
            <th className={th}>Kết quả</th>
            <th className={th}>Lỗi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id} className="border-t">
              <td className={`${td} whitespace-nowrap`}>{formatDateTime(d.createdAt)}</td>
              <td className={td}>
                <div>{d.eventType}</div>
                <code className="text-xs text-gray-400">{d.eventId}</code>
              </td>
              <td className={td}>{d.attempt}</td>
              <td className={td}>
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${d.success ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                  {d.statusCode ?? "—"} {d.success ? "Thành công" : "Thất bại"}
                </span>
              </td>
              <td className={`${td} text-xs text-gray-500 break-all`}>{d.errorMessage ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {deliveries.hasNextPage && (
        <button
          onClick={() => deliveries.fetchNextPage()}
          disabled={deliveries.isFetchingNextPage}
          className="text-xs text-brand hover:underline disabled:opacity-50">
          {deliveries.isFetchingNextPage ? "Đang tải..." : "Xem cũ hơn"}
        </button>
      )}
    </div>
  );
}

export function PublicApiWebhooksTab({ clientId }: { clientId: string }) {
  const { data: meta } = usePublicApiMeta();
  const webhooks = usePublicApiWebhooks(clientId);
  const action = usePublicApiWebhookAction();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const label = (resource: string) =>
    meta?.data.resources.find((r) => r.resource === resource)?.label ?? resource;

  if (webhooks.isLoading) return <Loading />;
  const rows = webhooks.data?.data ?? [];
  if (!rows.length)
    return (
      <div className="py-6 text-center text-sm text-gray-400">
        Client chưa đăng ký webhook nào (đối tác tự đăng ký qua API, cần quyền{" "}
        <code>webhooks:manage</code>).
      </div>
    );

  const run = (w: PublicApiWebhookItem, kind: "pause" | "resume" | "remove") =>
    action.mutate(
      { id: clientId, webhookId: w.id, action: kind },
      { onSettled: () => setConfirmDeleteId(null) }
    );

  return (
    <table className="w-full text-sm bg-white border rounded-lg">
      <thead className="bg-gray-50">
        <tr>
          <th className={th}>Dữ liệu</th>
          <th className={th}>URL nhận</th>
          <th className={th}>Trạng thái</th>
          <th className={th}>Gửi thành công gần nhất</th>
          <th className={th}>Lỗi gần nhất</th>
          <th className="w-28 px-3 py-2"></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((w) => {
          const expanded = expandedId === w.id;
          const status = WEBHOOK_STATUS[w.status] ?? WEBHOOK_STATUS.active;
          return (
            <Fragment key={w.id}>
              <tr
                onClick={() => setExpandedId(expanded ? null : w.id)}
                className={`border-t cursor-pointer ${expanded ? "bg-brand-soft" : "hover:bg-gray-50"}`}>
                <td className={td}>
                  <div className="font-medium">{label(w.resource)}</div>
                  <div className="text-xs text-gray-500">
                    {w.events.length ? w.events.join(", ") : "Mọi thay đổi"}
                  </div>
                </td>
                <td className={`${td} break-all max-w-xs`}>{w.url}</td>
                <td className={td}>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${status.cls}`}>
                    {status.label}
                  </span>
                  {w.status === "failing" && w.nextAttemptAt && (
                    <div className="text-xs text-gray-500 mt-0.5">
                      Thử lại lúc {formatDateTime(w.nextAttemptAt)}
                    </div>
                  )}
                  {w.pausedReason && (
                    <div className="text-xs text-gray-500 mt-0.5">{w.pausedReason}</div>
                  )}
                </td>
                <td className={`${td} whitespace-nowrap`}>{formatDateTime(w.lastSuccessAt)}</td>
                <td className={`${td} text-xs text-gray-500 break-all`}>
                  {w.lastError ? `${w.lastError} (${formatNumber(w.failureCount)} lần)` : ""}
                </td>
                <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    {w.status === "paused" || w.status === "inactive" ? (
                      <button
                        onClick={() => run(w, "resume")}
                        disabled={action.isPending}
                        title="Bật lại"
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-600 disabled:opacity-40">
                        <Play className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => run(w, "pause")}
                        disabled={action.isPending}
                        title="Tạm dừng"
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-600 disabled:opacity-40">
                        <Pause className="w-4 h-4" />
                      </button>
                    )}
                    {confirmDeleteId === w.id ? (
                      <button
                        onClick={() => run(w, "remove")}
                        disabled={action.isPending}
                        className="px-2 py-1 rounded bg-red-600 text-white text-xs font-medium whitespace-nowrap disabled:opacity-40">
                        Xác nhận xóa
                      </button>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(w.id)}
                        title="Xóa"
                        className="p-1.5 rounded hover:bg-red-50 text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
              {expanded && (
                <tr className="bg-brand-soft">
                  <td colSpan={6} className="px-3 pb-3 pt-1">
                    <div className="text-sm font-medium text-gray-700 mb-2">Lịch sử gửi</div>
                    <WebhookDeliveries clientId={clientId} webhookId={w.id} />
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

// ── Nhật ký ────────────────────────────────────────────────────────────────

const LOG_PAGE_SIZE = 20;
const METHOD_OPTIONS = ["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => ({ value: m, label: m }));
const STATUS_OPTIONS = [
  { value: "2xx", label: "Thành công (2xx)" },
  { value: "4xx", label: "Lỗi phía đối tác (4xx)" },
  { value: "5xx", label: "Lỗi máy chủ (5xx)" },
  { value: "401", label: "401 — Sai/hết hạn token" },
  { value: "403", label: "403 — Thiếu quyền / IP" },
  { value: "429", label: "429 — Vượt hạn mức" },
];

export function PublicApiLogsTab({ clientId }: { clientId: string }) {
  const [page, setPage] = useState(1);
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [pathInput, setPathInput] = useState("");
  const [path, setPath] = useState("");

  const query = useMemo(
    () => ({
      page,
      pageSize: LOG_PAGE_SIZE,
      method: method || undefined,
      status: status || undefined,
      path: path || undefined,
    }),
    [page, method, status, path]
  );
  const logs = usePublicApiLogs(clientId, query);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-36">
          <FilterSearchableSelect
            options={METHOD_OPTIONS}
            value={method}
            onChange={(v) => {
              setMethod(v);
              setPage(1);
            }}
            placeholder="Mọi phương thức"
          />
        </div>
        <div className="w-56">
          <FilterSearchableSelect
            options={STATUS_OPTIONS}
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            placeholder="Mọi kết quả"
          />
        </div>
        <input
          value={pathInput}
          onChange={(e) => setPathInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setPath(pathInput.trim());
              setPage(1);
            }
          }}
          placeholder="Đường dẫn chứa… (Enter)"
          className="w-64 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
        />
      </div>

      {logs.isLoading ? (
        <Loading />
      ) : !logs.data?.data.length ? (
        <div className="py-6 text-center text-sm text-gray-400">Không có lượt gọi nào</div>
      ) : (
        <table className="w-full text-sm bg-white border rounded-lg">
          <thead className="bg-gray-50">
            <tr>
              <th className={th}>Thời gian</th>
              <th className={th}>Yêu cầu</th>
              <th className={th}>Kết quả</th>
              <th className={`${th} text-right`}>Thời gian xử lý</th>
              <th className={th}>IP</th>
              <th className={th}>Request ID</th>
            </tr>
          </thead>
          <tbody>
            {logs.data.data.map((log) => (
              <tr key={log.id} className="border-t">
                <td className={`${td} whitespace-nowrap`}>{formatDateTime(log.createdAt)}</td>
                <td className={td}>
                  <span className="font-medium">{log.method}</span>{" "}
                  <span className="break-all">{log.path}</span>
                  {log.query && Object.keys(log.query).length > 0 && (
                    <div className="text-xs text-gray-500 break-all">
                      {new URLSearchParams(
                        Object.entries(log.query).map(([k, v]) => [k, String(v)])
                      ).toString()}
                    </div>
                  )}
                </td>
                <td className={td}>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusBadge(log.statusCode)}`}>
                    {log.statusCode}
                  </span>
                </td>
                <td className={`${td} text-right whitespace-nowrap`}>
                  {log.durationMs == null ? "—" : `${formatNumber(log.durationMs)} ms`}
                </td>
                <td className={`${td} whitespace-nowrap`}>{log.ipAddress ?? "—"}</td>
                <td className={td}>
                  <code className="text-xs text-gray-500">{log.requestId ?? ""}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <TablePagination
        page={page}
        total={logs.data?.total ?? 0}
        limit={LOG_PAGE_SIZE}
        unit="lượt gọi"
        onPageChange={setPage}
        loading={logs.isFetching}
        hideOnSinglePage
      />
    </div>
  );
}

// ── Thống kê ───────────────────────────────────────────────────────────────

export function PublicApiUsageTab({ clientId }: { clientId: string }) {
  const [days, setDays] = useState(7);
  const usage = usePublicApiUsage(clientId, days);
  const data = usage.data?.data;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        {[1, 7, 30].map((d) => (
          <button
            key={d}
            onClick={() => setDays(d)}
            className={`px-3 py-1 rounded-lg text-sm font-medium border ${
              days === d ? "border-brand text-brand bg-brand-soft" : "border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}>
            {d === 1 ? "Hôm nay" : `${d} ngày`}
          </button>
        ))}
      </div>

      {usage.isLoading || !data ? (
        <Loading />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ["Tổng lượt gọi", formatNumber(data.totals.calls)],
              [
                "Lỗi",
                `${formatNumber(data.totals.errors)}${
                  data.totals.calls
                    ? ` (${formatNumber((data.totals.errors / data.totals.calls) * 100, "en-US", { max: 1 })}%)`
                    : ""
                }`,
              ],
              ["P95 thời gian xử lý", data.totals.p95Ms == null ? "—" : `${formatNumber(data.totals.p95Ms)} ms`],
              ["60 phút qua", formatNumber(data.totals.lastHourCalls)],
            ].map(([label, value]) => (
              <div key={label} className="border rounded-lg px-3 py-2">
                <div className="text-xs text-gray-500">{label}</div>
                <div className="text-lg font-semibold text-gray-900">{value}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <table className="w-full text-sm bg-white border rounded-lg self-start">
              <thead className="bg-gray-50">
                <tr>
                  <th className={th}>Ngày</th>
                  <th className={`${th} text-right`}>Lượt gọi</th>
                  <th className={`${th} text-right`}>Lỗi</th>
                  <th className={`${th} text-right`}>TB xử lý</th>
                </tr>
              </thead>
              <tbody>
                {[...data.daily].reverse().map((d) => (
                  <tr key={d.date} className="border-t">
                    <td className={td}>{new Date(`${d.date}T00:00:00`).toLocaleDateString("vi-VN")}</td>
                    <td className={`${td} text-right`}>{formatNumber(d.calls)}</td>
                    <td className={`${td} text-right ${d.errors ? "text-red-600" : ""}`}>{formatNumber(d.errors)}</td>
                    <td className={`${td} text-right`}>{d.avgMs == null ? "—" : `${formatNumber(d.avgMs)} ms`}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-4">
              <table className="w-full text-sm bg-white border rounded-lg">
                <thead className="bg-gray-50">
                  <tr>
                    <th className={th}>Endpoint gọi nhiều nhất</th>
                    <th className={`${th} text-right`}>Lượt</th>
                    <th className={`${th} text-right`}>Lỗi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topPaths.length ? (
                    data.topPaths.map((p) => (
                      <tr key={`${p.method} ${p.path}`} className="border-t">
                        <td className={`${td} break-all`}>
                          <span className="font-medium">{p.method}</span> {p.path}
                        </td>
                        <td className={`${td} text-right`}>{formatNumber(p.calls)}</td>
                        <td className={`${td} text-right`}>{formatNumber(p.errors)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-4 text-center text-gray-400">Chưa có dữ liệu</td>
                    </tr>
                  )}
                </tbody>
              </table>

              {data.byStatus.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {data.byStatus.map((s) => (
                    <span key={s.statusCode} className={`px-2 py-0.5 rounded text-xs font-medium ${statusBadge(s.statusCode)}`}>
                      {s.statusCode}: {formatNumber(s.calls)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
