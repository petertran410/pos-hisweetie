"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { SalesEventsTable } from "@/components/sales-events/SalesEventsTable";
import { SalesEventFormModal } from "@/components/sales-events/SalesEventFormModal";
import type { SalesEvent } from "@/lib/types/sales-event";

export default function SalesEventsPage() {
  // undefined = đóng modal, null = tạo mới
  const [editing, setEditing] = useState<SalesEvent | null | undefined>(
    undefined
  );

  return (
    <PagePermissionGuard resource="settings" action="update">
      <div className="flex flex-col h-full">
        <div className="p-6 border-b bg-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">Sự kiện bán hàng</h1>
              <p className="text-gray-600 mt-1">
                Bán cho khách sự kiện ở chi nhánh đã chọn thì chỉ tìm được sản
                phẩm có trong hàng nguồn của sự kiện (phiếu chuyển / hóa đơn),
                tồn tính theo hàng nguồn (SL nguồn − đã bán), và QR thanh toán
                dùng tài khoản cố định.
              </p>
            </div>
            <button
              onClick={() => setEditing(null)}
              className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium flex items-center gap-1.5 shrink-0">
              <Plus className="w-4 h-4" />
              Tạo sự kiện
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <SalesEventsTable onEdit={(e) => setEditing(e)} />
        </div>
      </div>

      {editing !== undefined && (
        <SalesEventFormModal
          event={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </PagePermissionGuard>
  );
}
