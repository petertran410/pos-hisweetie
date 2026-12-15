"use client";

import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { MisaBankAccountMapsPanel } from "@/components/misa-receipt/MisaBankAccountMapsPanel";

export default function MisaBankAccountSettingsPage() {
  return (
    <PagePermissionGuard resource="misa_settings" action="edit">
      <MisaBankAccountMapsPanel />
    </PagePermissionGuard>
  );
}
