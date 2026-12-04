"use client";

import { useState } from "react";
import { UsersTable } from "@/components/admin/UsersTable";
import { UserFormModal } from "@/components/admin/UserFormModal";
import { useAllUsers, useSyncLarkAvatars } from "@/lib/hooks/useUsers";
import { Plus, RefreshCw, Search } from "lucide-react";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { usePageSize } from "@/lib/hooks/usePageSize";

export default function UsersPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = usePageSize("usersPageSize");
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);

  const { data, isLoading } = useAllUsers({ search, page, limit });
  const syncAvatars = useSyncLarkAvatars();

  const handleCreate = () => {
    setEditingUserId(null);
    setIsModalOpen(true);
  };

  const handleEdit = (user: any) => {
    setEditingUserId(user.id);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingUserId(null);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-6 border-b bg-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold">Quản lý người dùng</h1>
          </div>
          <div className="flex items-center gap-2">
            <PermissionGate resource="users" action="update">
              <button
                onClick={() => syncAvatars.mutate()}
                disabled={syncAvatars.isPending}
                title="Lấy lại avatar của mọi người dùng có Lark ID từ tài khoản Lark (tự chạy mỗi ngày lúc 3:15)"
                className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50">
                <RefreshCw
                  className={`w-4 h-4 ${syncAvatars.isPending ? "animate-spin" : ""}`}
                />
                Đồng bộ avatar Lark
              </button>
            </PermissionGate>
            <PermissionGate resource="users" action="create">
              <button
                onClick={handleCreate}
                className="flex items-center gap-2 px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand-dark">
                <Plus className="w-5 h-5" />
                Thêm người dùng
              </button>
            </PermissionGate>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tên, email, số điện thoại..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 border rounded-lg"
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <UsersTable
          users={data?.data || []}
          isLoading={isLoading}
          total={data?.total || 0}
          page={page}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
          onEdit={handleEdit}
        />
      </div>

      {isModalOpen && (
        <UserFormModal userId={editingUserId} onClose={handleCloseModal} />
      )}
    </div>
  );
}
