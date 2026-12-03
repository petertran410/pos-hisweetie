"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { TablePagination } from "@/components/shared/TablePagination";
import { CarrierFormModal } from "@/components/carriers/CarrierFormModal";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { confirmAction } from "@/lib/chat/confirm";
import { useCarriers, useDeleteCarrier, useGeocodeCarriers } from "@/lib/hooks/useCarriers";
import { useBranches } from "@/lib/hooks/useBranches";
import { useIsAdmin } from "@/lib/hooks/useCan";
import { CARRIER_TYPE_LABEL, carrierRegion, type Carrier, type CarrierType } from "@/lib/types/carrier";

const money = (n: number | null) => (n === null ? "—" : n === 0 ? "Free" : n.toLocaleString("vi-VN"));
const MISSING = "rounded bg-amber-100 px-1 text-[11px] text-amber-800";
const TYPE_OPTIONS = [
  ...(Object.keys(CARRIER_TYPE_LABEL) as CarrierType[]).map((t) => ({ value: t, label: CARRIER_TYPE_LABEL[t] })),
  { value: "none", label: "Chưa có loại" },
];

/** Khách hàng → Chành xe: danh sách chành / nhà xe gửi hàng đi tỉnh, theo chi nhánh Sài Gòn / Hà Nội. */
export default function CarriersPage() {
  // ?Code=CXSG0001 (link từ trang khác) → tìm sẵn theo mã
  const codeParam = useSearchParams().get("Code") ?? "";
  const [q, setQ] = useState(codeParam);
  const [search, setSearch] = useState(codeParam);
  const [branch, setBranch] = useState("");
  const { data: allBranches } = useBranches();
  const branchOptions = useMemo(
    () =>
      (allBranches ?? []).filter((b) => b.isActive && carrierRegion(b)).map((b) => ({ value: String(b.id), label: b.name })),
    [allBranches]
  );
  const [type, setType] = useState<CarrierType | "none" | "">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [editing, setEditing] = useState<Carrier | null | undefined>(undefined);
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const { data, isLoading, isFetching, error } = useCarriers({
    search: search || undefined,
    branchId: branch ? Number(branch) : undefined,
    type: type || undefined,
    page,
    pageSize,
  });
  const remove = useDeleteCarrier();
  const geocode = useGeocodeCarriers();
  const isAdmin = useIsAdmin();
  const rows = data?.data ?? [];
  const total = data?.total ?? 0;

  return (
    <PagePermissionGuard resource="carriers" action="view">
      <div className="h-full w-full overflow-y-auto border-t p-4" style={{ borderColor: "var(--dt-border)" }}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">Chành xe</h1>
            <p className="text-[12.5px] text-gray-500">
              Nhà xe / chành gửi hàng đi tỉnh. Toạ độ tự sinh từ địa chỉ nhận hàng
              {data && !data.geocoding.configured && " (chưa cấu hình TRACKASIA_API_KEY nên chưa lấy được toạ độ)"}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Chỉ tài khoản Admin / Super Admin */}
            {isAdmin && data?.geocoding.configured && (
              <PermissionGate resource="carriers" action="update">
                <button
                  onClick={() => geocode.mutate()}
                  disabled={geocode.isPending}
                  className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50">
                  {geocode.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
                  Cập nhật toạ độ còn thiếu
                </button>
              </PermissionGate>
            )}
            <PermissionGate resource="carriers" action="create">
              <button
                onClick={() => setEditing(null)}
                className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark transition-colors">
                <Plus className="h-4 w-4" />
                Thêm chành
              </button>
            </PermissionGate>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2" style={{ borderColor: "var(--dt-border)" }}>
            <Search className="h-4 w-4 text-gray-400" aria-hidden />
            <span className="sr-only">Tìm chành xe</span>
            <input
              className="w-72 bg-transparent text-sm outline-none"
              placeholder="Tìm mã, tên, SĐT, khu vực, bến bãi, địa chỉ…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <div className="w-44">
            <FilterSearchableSelect
              options={branchOptions}
              value={branch}
              onChange={(v) => {
                setBranch(v);
                setPage(1);
              }}
              placeholder="Tất cả chi nhánh"
              searchable={false}
            />
          </div>
          <div className="w-44">
            <FilterSearchableSelect
              options={TYPE_OPTIONS}
              value={type}
              onChange={(v) => {
                setType(v as CarrierType | "none" | "");
                setPage(1);
              }}
              placeholder="Tất cả loại"
              searchable={false}
            />
          </div>
        </div>

        <div className={`overflow-x-auto rounded-lg border bg-white ${isFetching ? "opacity-70" : ""}`} style={{ borderColor: "var(--dt-border)" }}>
          <table className="w-full min-w-[1500px] text-[13px]">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                <th className="px-3 py-2 font-medium">Mã</th>
                <th className="px-3 py-2 font-medium">Chi nhánh</th>
                <th className="px-3 py-2 font-medium">Loại</th>
                <th className="px-3 py-2 font-medium">Khu vực đến</th>
                <th className="px-3 py-2 font-medium">Tên chành</th>
                <th className="px-3 py-2 font-medium">Bến bãi</th>
                <th className="px-3 py-2 font-medium">Địa chỉ nhận hàng</th>
                <th className="px-3 py-2 font-medium">Địa chỉ điểm đến</th>
                <th className="px-3 py-2 font-medium">SĐT</th>
                <th className="px-3 py-2 font-medium">Cut-off</th>
                <th className="px-3 py-2 font-medium text-right whitespace-nowrap">Bán tải</th>
                <th className="px-3 py-2 font-medium text-right whitespace-nowrap">Tải nhỏ</th>
                <th className="px-3 py-2 font-medium text-right whitespace-nowrap">Tải lớn</th>
                <th className="px-3 py-2 font-medium text-right whitespace-nowrap">Xe máy</th>
                <th className="px-3 py-2 font-medium">Ghi chú</th>
                <th className="px-3 py-2" aria-label="Thao tác" />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t align-top hover:bg-gray-50" style={{ borderColor: "var(--dt-border)" }}>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{c.code}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{c.branch.name}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{c.type ? CARRIER_TYPE_LABEL[c.type] : <span className={MISSING}>Thiếu</span>}</td>
                  <td className="px-3 py-2 min-w-[140px]">{c.destinationArea}</td>
                  <td className="px-3 py-2 min-w-[180px] font-medium">{c.name}</td>
                  <td className="px-3 py-2 min-w-[140px]">{c.yard ?? "—"}</td>
                  <td className="px-3 py-2 min-w-[220px]">
                    {c.pickupAddress ?? <span className={MISSING}>Thiếu</span>}
                    {c.latitude !== null && c.longitude !== null && (
                      <a
                        href={`https://www.google.com/maps?q=${c.latitude},${c.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 flex items-center gap-1 text-[11.5px] text-brand hover:underline">
                        <MapPin className="h-3 w-3" aria-hidden />
                        {c.latitude.toFixed(5)}, {c.longitude.toFixed(5)}
                      </a>
                    )}
                  </td>
                  <td className="px-3 py-2 min-w-[160px]">{c.destinationAddress ?? "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{c.phone ?? <span className={MISSING}>Thiếu</span>}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{c.cutoff ?? "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(c.feeBanTai)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(c.feeTaiNho)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(c.feeTaiLon)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(c.feeXeMay)}</td>
                  <td className="px-3 py-2 min-w-[200px] text-gray-600">{c.note ?? ""}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <PermissionGate resource="carriers" action="update">
                        <button onClick={() => setEditing(c)} aria-label={`Sửa ${c.code}`} className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-brand">
                          <Pencil className="h-4 w-4" />
                        </button>
                      </PermissionGate>
                      <PermissionGate resource="carriers" action="delete">
                        <button
                          aria-label={`Xoá ${c.code}`}
                          disabled={remove.isPending}
                          onClick={async () => {
                            if (await confirmAction(`Xoá chành ${c.code} — ${c.name}? Không khôi phục được.`)) remove.mutate(c.id);
                          }}
                          className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </PermissionGate>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {isLoading && (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Đang tải…
            </p>
          )}
          {error && <p className="py-8 text-center text-sm text-red-600">{(error as Error).message}</p>}
          {!isLoading && !error && !rows.length && <p className="py-8 text-center text-sm text-gray-500">Chưa có chành xe nào.</p>}
        </div>
        {total > 0 && (
          <TablePagination
            page={page}
            totalPages={Math.max(1, Math.ceil(total / pageSize))}
            total={total}
            limit={pageSize}
            unit="chành"
            onPageChange={setPage}
            onLimitChange={(l) => {
              setPageSize(l);
              setPage(1);
            }}
          />
        )}
        {editing !== undefined && <CarrierFormModal carrier={editing} onClose={() => setEditing(undefined)} />}
      </div>
    </PagePermissionGuard>
  );
}
