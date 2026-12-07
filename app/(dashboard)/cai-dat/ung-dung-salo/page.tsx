"use client";

import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { SaloDownloadCard } from "@/components/settings/SaloDownloadCard";
import { SaloPublishCard } from "@/components/settings/SaloPublishCard";
import { SaloReleasesTable } from "@/components/settings/SaloReleasesTable";
import { useSaloReleases } from "@/lib/hooks/useSaloReleases";

export default function SaloAppPage() {
  const { data: releases, isLoading, error } = useSaloReleases();
  const latest = releases?.[0];

  return (
    <PagePermissionGuard resource="salo" action="update">
      <div className="flex flex-col h-full">
        <div className="p-6 border-b bg-white">
          <h1 className="text-2xl font-bold">Ứng dụng Salo</h1>
          <p className="text-gray-600 mt-1">
            App Zalo cho Mac có sẵn khối POS (chat Smax, AI xác nhận đơn, chèn
            sản phẩm). Chỉ người có quyền mới tải được app và nhận bản cập nhật.
          </p>
        </div>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
          <SaloDownloadCard
            latest={latest}
            loading={isLoading}
            error={error as Error | null}
          />
          <PermissionGate resource="salo" action="manage">
            <SaloPublishCard latestBuild={latest?.build} />
          </PermissionGate>
          {releases && releases.length > 0 && (
            <SaloReleasesTable releases={releases} />
          )}
        </div>
      </div>
    </PagePermissionGuard>
  );
}
