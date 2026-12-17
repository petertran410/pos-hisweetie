"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { KeyRound, X } from "lucide-react";
import { toast } from "sonner";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { FilterMultiSelect } from "@/components/ui/filters";
import { LoadingButton } from "@/components/ui/LoadingButton";
import { NumericInput } from "@/components/ui/NumericInput";
import { useBranches } from "@/lib/hooks/useBranches";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import {
  useCreatePublicApiClient,
  usePublicApiMeta,
  useUpdatePublicApiClient,
} from "@/lib/hooks/usePublicApiClients";
import type {
  PublicApiClientItem,
  PublicApiClientWithSecret,
} from "@/lib/types/public-api";

const inputCls =
  "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand";
const labelCls = "block text-sm font-medium text-gray-700 mb-1";

/** Tạo / sửa OAuth client: thông tin, quyền (scope), phạm vi chi nhánh, bảo mật. */
export function PublicApiClientFormModal({
  client,
  onClose,
  onCreated,
}: {
  client: PublicApiClientItem | null;
  onClose: () => void;
  onCreated?: (client: PublicApiClientWithSecret) => void;
}) {
  const { data: meta } = usePublicApiMeta();
  const { data: branches } = useBranches();
  const { data: users } = useUsersForFilter();
  const create = useCreatePublicApiClient();
  const update = useUpdatePublicApiClient();

  const [name, setName] = useState(client?.name ?? "");
  const [description, setDescription] = useState(client?.description ?? "");
  const [scopes, setScopes] = useState<string[]>(client?.scopes ?? []);
  const [branchIds, setBranchIds] = useState<string[]>(
    (client?.allowedBranchIds ?? []).map(String)
  );
  const [actingUserId, setActingUserId] = useState(
    client?.actingUserId ? String(client.actingUserId) : ""
  );
  const [ttl, setTtl] = useState(client?.accessTokenTtl ?? 3600);
  const [rateLimit, setRateLimit] = useState(client?.rateLimitPerHour ?? 5000);
  const [ipText, setIpText] = useState((client?.ipAllowlist ?? []).join("\n"));

  const selected = useMemo(() => new Set(scopes), [scopes]);
  const toggleScope = (scope: string) =>
    setScopes((current) =>
      current.includes(scope)
        ? current.filter((s) => s !== scope)
        : [...current, scope]
    );

  const branchOptions = useMemo(
    () => (branches || []).map((b) => ({ value: String(b.id), label: b.name })),
    [branches]
  );
  const userOptions = useMemo(
    () => (users || []).map((u) => ({ value: String(u.id), label: u.name })),
    [users]
  );
  const defaultUserName = useMemo(() => {
    const id = meta?.data.defaults.actingUserId;
    return users?.find((u) => u.id === id)?.name;
  }, [meta, users]);

  // Quyền đọc chia khối: dữ liệu bán hàng (POS) và Smax / Chat.
  const readGroups = [
    { key: "pos", title: "Đọc dữ liệu bán hàng" },
    { key: "smax", title: "Đọc dữ liệu Smax / Chat" },
  ]
    .map((group) => {
      const resources = (meta?.data.resources ?? []).filter(
        (r) => (r.group ?? "pos") === group.key
      );
      const groupScopes = resources.map((r) => r.scope);
      return {
        ...group,
        resources,
        groupScopes,
        allSelected:
          groupScopes.length > 0 && groupScopes.every((s) => selected.has(s)),
      };
    })
    .filter((group) => group.resources.length > 0);

  const handleSave = async () => {
    if (!name.trim()) return toast.error("Nhập tên tích hợp");
    if (!Number.isInteger(ttl) || ttl < 300 || ttl > 86400)
      return toast.error("Thời hạn token phải từ 300 đến 86,400 giây");
    if (!Number.isInteger(rateLimit) || rateLimit < 60 || rateLimit > 100000)
      return toast.error("Hạn mức phải từ 60 đến 100,000 request/giờ");

    const payload = {
      name: name.trim(),
      description: description.trim(),
      scopes,
      allowedBranchIds: branchIds.map(Number),
      actingUserId: actingUserId ? Number(actingUserId) : null,
      accessTokenTtl: ttl,
      rateLimitPerHour: rateLimit,
      ipAllowlist: ipText
        .split(/[\n,]/)
        .map((line) => line.trim())
        .filter(Boolean),
    };

    try {
      if (client) {
        await update.mutateAsync({ id: client.id, ...payload });
        onClose();
      } else {
        const result = await create.mutateAsync(payload);
        onCreated?.(result.data);
      }
    } catch {
      // Lỗi đã báo bằng toast trong hook; giữ modal để sửa.
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className="bg-white rounded-lg w-full max-w-3xl max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-brand" />
            {client ? `Sửa client ${client.name}` : "Tạo OAuth client"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Tên tích hợp *</label>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Website hisweetie.vn"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Mô tả</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Đơn vị, người phụ trách, mục đích"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Mẫu quyền theo kiểu tích hợp</label>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {meta?.data.presets.map((preset) => {
                const active =
                  preset.scopes.length === scopes.length &&
                  preset.scopes.every((s) => selected.has(s));
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setScopes(preset.scopes)}
                    className={`text-left border rounded-lg px-3 py-2 ${
                      active
                        ? "border-brand bg-brand-soft"
                        : "border-gray-200 hover:bg-gray-50"
                    }`}>
                    <span className="block text-sm font-medium text-gray-900">
                      {preset.label}
                    </span>
                    <span className="block text-xs text-gray-500 mt-0.5">
                      {preset.description}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Bấm một mẫu để chọn sẵn quyền, sau đó tick thêm/bớt bên dưới.
            </p>
          </div>

          {readGroups.map((group) => (
            <div key={group.key}>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-700">
                  {group.title} (
                  {group.groupScopes.filter((s) => selected.has(s)).length}/
                  {group.groupScopes.length})
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setScopes((current) =>
                      group.allSelected
                        ? current.filter((s) => !group.groupScopes.includes(s))
                        : [...new Set([...current, ...group.groupScopes])]
                    )
                  }
                  className="text-xs text-brand hover:underline">
                  {group.allSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5 border border-gray-200 rounded-lg p-3">
                {group.resources.map((r) => (
                  <label
                    key={r.scope}
                    className="flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={selected.has(r.scope)}
                      onChange={() => toggleScope(r.scope)}
                      className="accent-brand"
                    />
                    {r.label}
                  </label>
                ))}
              </div>
            </div>
          ))}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Ghi dữ liệu & quyền đặc biệt
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1.5 border border-gray-200 rounded-lg p-3">
              {meta?.data.specialScopes.map((s) => (
                <label
                  key={s.scope}
                  className="flex items-start gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={selected.has(s.scope)}
                    onChange={() => toggleScope(s.scope)}
                    className="accent-brand mt-0.5"
                  />
                  <span>
                    <code className="text-xs text-gray-500">{s.scope}</code>
                    <span className="block">{s.label}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Chi nhánh được phép</label>
              <FilterMultiSelect
                size="form"
                options={branchOptions}
                values={branchIds}
                onChange={setBranchIds}
                placeholder="Tất cả chi nhánh"
                searchPlaceholder="Tìm chi nhánh..."
                multiLabel={(n) => `${n} chi nhánh`}
              />
              <p className="text-xs text-gray-500 mt-1">
                Giới hạn chứng từ, tồn kho đọc/ghi được. Khách hàng, sản phẩm
                dùng chung không bị giới hạn.
              </p>
            </div>
            <div>
              <label className={labelCls}>Nhân viên đứng tên thao tác ghi</label>
              <SearchableSelect
                variant="form"
                options={userOptions}
                value={actingUserId}
                onChange={setActingUserId}
                placeholder={
                  defaultUserName
                    ? `Mặc định: ${defaultUserName}`
                    : "Mặc định của hệ thống"
                }
                searchPlaceholder="Tìm nhân viên..."
                clearable
              />
              <p className="text-xs text-gray-500 mt-1">
                Hiện trong lịch sử thao tác của đơn/hóa đơn do client tạo.
              </p>
            </div>
            <div>
              <label className={labelCls}>Thời hạn access token (giây)</label>
              <NumericInput
                value={ttl}
                onValueChange={setTtl}
                maxFractionDigits={0}
                className={inputCls}
              />
              <p className="text-xs text-gray-500 mt-1">
                300–86,400. Mặc định 3,600 (60 phút).
              </p>
            </div>
            <div>
              <label className={labelCls}>Hạn mức request / giờ</label>
              <NumericInput
                value={rateLimit}
                onValueChange={setRateLimit}
                maxFractionDigits={0}
                className={inputCls}
              />
              <p className="text-xs text-gray-500 mt-1">
                Tính chung mọi endpoint. Vượt thì trả 429.
              </p>
            </div>
            <div className="col-span-2">
              <label className={labelCls}>IP được phép gọi</label>
              <textarea
                value={ipText}
                onChange={(e) => setIpText(e.target.value)}
                rows={3}
                placeholder={"Mỗi dòng 1 IP hoặc dải CIDR, vd:\n203.0.113.10\n198.51.100.0/24"}
                className={`${inputCls} font-mono`}
              />
              <p className="text-xs text-gray-500 mt-1">
                Để trống = mọi IP được gọi.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t">
          <span className="text-xs text-gray-500">
            Đã chọn {scopes.length} quyền
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-600">
              Đóng
            </button>
            <LoadingButton
              onClick={handleSave}
              loading={create.isPending || update.isPending}
              className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium disabled:opacity-50">
              {client ? "Lưu" : "Tạo client"}
            </LoadingButton>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
