"use client";

import { useState } from "react";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { SaloDownloadCard } from "@/components/settings/SaloDownloadCard";
import { SaloPublishCard } from "@/components/settings/SaloPublishCard";
import { SaloReleasesTable } from "@/components/settings/SaloReleasesTable";
import { SaloLinksPanel } from "@/components/settings/SaloLinksPanel";
import { useCan } from "@/lib/hooks/useCan";
import { useSalo2Releases } from "@/lib/hooks/useSaloReleases";

type Tab = "app" | "links";

export default function SaloAppPage() {
  const { data: releases, isLoading, error } = useSalo2Releases();
  const latest = releases?.[0];
  // Lịch sử liên kết của mọi tài khoản: chỉ người tải được bản mới lên (salo:manage)
  const canManage = useCan("salo", "manage");
  const [tab, setTab] = useState<Tab>("app");
  const shown = canManage ? tab : "app";

  return (
    <PagePermissionGuard resource="salo" action="update">
      <div className="flex flex-col h-full">
        <div className="p-6 border-b bg-white">
          <h1 className="text-2xl font-bold">Ứng dụng Salo</h1>
          <p className="text-gray-600 mt-1">
            Salo2 là app Zalo cho macOS và Windows có sẵn khối POS (chat Smax,
            AI xác nhận đơn, chèn sản phẩm). Chỉ người có quyền mới tải được app
            và nhận bản cập nhật.
          </p>
          {canManage && (
            <div role="tablist" aria-label="Ứng dụng Salo" className="-mb-6 mt-4 flex gap-6">
              {(
                [
                  ["app", "Ứng dụng"],
                  ["links", "Lịch sử liên kết"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={`salo-tab-${key}`}
                  aria-selected={shown === key}
                  aria-controls={`salo-panel-${key}`}
                  onClick={() => setTab(key)}
                  className={`-mb-px whitespace-nowrap border-b-2 pb-2 text-sm font-medium transition-colors ${
                    shown === key
                      ? "border-brand text-brand"
                      : "border-transparent text-gray-500 hover:text-gray-800"
                  }`}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {shown === "links" ? (
          <div
            role="tabpanel"
            id="salo-panel-links"
            aria-labelledby="salo-tab-links"
            className="flex min-h-0 flex-1 flex-col p-6">
            <SaloLinksPanel />
          </div>
        ) : (
        <div
          role={canManage ? "tabpanel" : undefined}
          id="salo-panel-app"
          aria-labelledby={canManage ? "salo-tab-app" : undefined}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
          <SaloDownloadCard
            latest={latest}
            loading={isLoading}
            error={error as Error | null}
          />
          <PermissionGate resource="salo" action="manage">
            <SaloPublishCard latest={latest} />
          </PermissionGate>
          {releases && releases.length > 0 && (
            <SaloReleasesTable releases={releases} />
          )}
        </div>
        )}
      </div>
    </PagePermissionGuard>
  );
}
