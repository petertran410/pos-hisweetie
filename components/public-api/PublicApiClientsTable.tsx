"use client";

import { Fragment, useState } from "react";
import { AlertTriangle, Pencil, Power, RefreshCw } from "lucide-react";
import {
  usePublicApiClients,
  useRotatePublicApiSecret,
  useSetPublicApiClientActive,
} from "@/lib/hooks/usePublicApiClients";
import { formatNumber } from "@/lib/utils";
import type {
  PublicApiClientItem,
  PublicApiClientWithSecret,
} from "@/lib/types/public-api";
import { CredentialField } from "./PublicApiSecretDialog";
import {
  PublicApiAccessTab,
  PublicApiLogsTab,
  PublicApiUsageTab,
  PublicApiWebhooksTab,
  formatDateTime,
} from "./PublicApiClientTabs";

const th = "text-left px-4 py-3 font-medium text-gray-700 whitespace-nowrap";
const COLS = 7;

type Tab = "access" | "webhooks" | "logs" | "usage";

function PublicApiClientDetail({ client }: { client: PublicApiClientItem }) {
  const [tab, setTab] = useState<Tab>("access");
  const tabs: { key: Tab; label: string }[] = [
    { key: "access", label: `Quyền truy cập (${client.scopes.length})` },
    { key: "webhooks", label: `Webhook (${client.webhookCount ?? 0})` },
    { key: "logs", label: "Nhật ký gọi API" },
    { key: "usage", label: "Thống kê" },
  ];
  return (
    <div className="m-2 rounded-lg border-2 border-brand bg-white">
      <div className="flex border-b px-4">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 ${
              tab === t.key
                ? "border-brand text-brand"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="p-4">
        {tab === "access" && <PublicApiAccessTab client={client} />}
        {tab === "webhooks" && <PublicApiWebhooksTab clientId={client.id} />}
        {tab === "logs" && <PublicApiLogsTab clientId={client.id} />}
        {tab === "usage" && <PublicApiUsageTab clientId={client.id} />}
      </div>
    </div>
  );
}

export function PublicApiClientsTable({
  onEdit,
  onSecret,
}: {
  onEdit: (client: PublicApiClientItem) => void;
  onSecret: (client: PublicApiClientWithSecret) => void;
}) {
  const { data, isLoading, isError } = usePublicApiClients();
  const setActive = useSetPublicApiClientActive();
  const rotate = useRotatePublicApiSecret();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  /** Thao tác 2 bước: bấm lần 1 hiện nút "Xác nhận…". */
  const [confirm, setConfirm] = useState<{ id: string; kind: "rotate" | "deactivate" } | null>(null);
  const clients = data?.data ?? [];

  return (
    <div className="bg-white border rounded-lg overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b">
          <tr>
            <th className={th}>Tích hợp</th>
            <th className={th}>Client ID</th>
            <th className={th}>Quyền</th>
            <th className={th}>Gọi API gần nhất</th>
            <th className={th}>Webhook</th>
            <th className={th}>Trạng thái</th>
            <th className="w-40 px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {isLoading && (
            <tr>
              <td colSpan={COLS} className="text-center py-8 text-gray-500">
                Đang tải...
              </td>
            </tr>
          )}
          {isError && (
            <tr>
              <td colSpan={COLS} className="text-center py-8 text-red-600">
                Không thể tải danh sách OAuth client.
              </td>
            </tr>
          )}
          {!isLoading && !isError && !clients.length && (
            <tr>
              <td colSpan={COLS} className="text-center py-8 text-gray-500">
                Không có OAuth client nào
              </td>
            </tr>
          )}
          {clients.map((c) => {
            const expanded = expandedId === c.id;
            const confirming = confirm?.id === c.id ? confirm.kind : null;
            return (
              <Fragment key={c.id}>
                <tr
                  onClick={() => setExpandedId(expanded ? null : c.id)}
                  className={`border-b last:border-b-0 cursor-pointer ${
                    expanded ? "bg-brand-soft" : "hover:bg-gray-50"
                  }`}>
                  <td className="px-4 py-3 font-medium align-top">
                    {c.name}
                    {c.description && (
                      <div className="text-xs text-gray-500 font-normal max-w-xs">
                        {c.description}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top w-80" onClick={(e) => e.stopPropagation()}>
                    {/* CredentialField bẻ chữ (break-all) → thiếu min-w thì bảng co cột về 1 ký tự. */}
                    <div className="min-w-[20rem]">
                      <CredentialField value={c.clientId} />
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top whitespace-nowrap">
                    {c.scopes.length ? (
                      `${formatNumber(c.scopes.length)} quyền`
                    ) : (
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">
                        Chưa cấp quyền
                      </span>
                    )}
                    <div className="text-xs text-gray-500">
                      {c.allowedBranchIds.length
                        ? `${c.allowedBranchIds.length} chi nhánh`
                        : "Mọi chi nhánh"}
                      {c.ipAllowlist.length ? " · giới hạn IP" : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top whitespace-nowrap text-gray-600">
                    {formatDateTime(c.lastUsedAt)}
                  </td>
                  <td className="px-4 py-3 align-top whitespace-nowrap text-gray-600">
                    {formatNumber(c.webhookCount ?? 0)}
                    {!!c.failingWebhookCount && (
                      <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">
                        <AlertTriangle className="w-3 h-3" />
                        {c.failingWebhookCount} lỗi
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${
                        c.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                      }`}>
                      {c.isActive ? "Đang hoạt động" : "Đã tắt"}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      {confirming === "rotate" ? (
                        <button
                          onClick={() =>
                            rotate.mutate(c.id, {
                              onSuccess: (res) => onSecret(res.data),
                              onSettled: () => setConfirm(null),
                            })
                          }
                          disabled={rotate.isPending}
                          className="px-2 py-1 rounded bg-red-600 text-white text-xs font-medium whitespace-nowrap disabled:opacity-40">
                          Xác nhận cấp secret mới
                        </button>
                      ) : confirming === "deactivate" ? (
                        <button
                          onClick={() =>
                            setActive.mutate(
                              { id: c.id, isActive: false },
                              { onSettled: () => setConfirm(null) }
                            )
                          }
                          disabled={setActive.isPending}
                          className="px-2 py-1 rounded bg-red-600 text-white text-xs font-medium whitespace-nowrap disabled:opacity-40">
                          Xác nhận tắt client
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => onEdit(c)}
                            title="Sửa quyền & cấu hình"
                            className="p-1.5 rounded hover:bg-gray-100 text-gray-600">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setConfirm({ id: c.id, kind: "rotate" })}
                            title="Cấp Client Secret mới (secret cũ mất hiệu lực ngay)"
                            className="p-1.5 rounded hover:bg-gray-100 text-gray-600">
                            <RefreshCw className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              c.isActive
                                ? setConfirm({ id: c.id, kind: "deactivate" })
                                : setActive.mutate({ id: c.id, isActive: true })
                            }
                            disabled={setActive.isPending}
                            title={c.isActive ? "Tắt client (token đã cấp mất hiệu lực ngay)" : "Bật client"}
                            className="p-1.5 rounded hover:bg-gray-100 text-gray-600 disabled:opacity-40">
                            <Power className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {confirming && (
                        <button
                          onClick={() => setConfirm(null)}
                          className="px-2 py-1 rounded border text-xs font-medium text-gray-600 hover:bg-gray-50">
                          Huỷ
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                {expanded && (
                  <tr className="border-b bg-brand-soft">
                    <td colSpan={COLS} className="p-0">
                      <PublicApiClientDetail client={c} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
