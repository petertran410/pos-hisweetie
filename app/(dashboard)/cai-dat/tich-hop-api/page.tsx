"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { PublicApiClientFormModal } from "@/components/public-api/PublicApiClientFormModal";
import { PublicApiClientsTable } from "@/components/public-api/PublicApiClientsTable";
import { PublicApiSecretDialog } from "@/components/public-api/PublicApiSecretDialog";
import type {
  PublicApiClientItem,
  PublicApiClientWithSecret,
} from "@/lib/types/public-api";

export default function PublicApiClientsPage() {
  // undefined = đóng modal, null = tạo mới
  const [editing, setEditing] = useState<PublicApiClientItem | null | undefined>(
    undefined
  );
  const [secret, setSecret] = useState<PublicApiClientWithSecret | null>(null);

  return (
    <PagePermissionGuard resource="public_api" action="manage">
      <div className="flex flex-col h-full">
        <div className="p-6 border-b bg-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">Tích hợp API</h1>
              <p className="text-gray-600 mt-1">
                OAuth client cho website, CRM, kế toán, vận chuyển kết nối vào
                POS qua <code>/api/public/v1</code>. Mỗi client chỉ gọi được
                những quyền đã tick; Client Secret chỉ hiển thị một lần. Không
                có xoá client — chỉ bật/tắt để giữ nhật ký đối soát.
              </p>
            </div>
            <button
              onClick={() => setEditing(null)}
              className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium flex items-center gap-1.5 shrink-0">
              <Plus className="w-4 h-4" />
              Tạo OAuth client
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <PublicApiClientsTable onEdit={setEditing} onSecret={setSecret} />
        </div>
      </div>

      {editing !== undefined && (
        <PublicApiClientFormModal
          client={editing}
          onClose={() => setEditing(undefined)}
          onCreated={(client) => {
            setEditing(undefined);
            setSecret(client);
          }}
        />
      )}
      {secret && (
        <PublicApiSecretDialog value={secret} onClose={() => setSecret(null)} />
      )}
    </PagePermissionGuard>
  );
}
