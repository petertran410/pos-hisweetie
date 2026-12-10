"use client";

import { useState } from "react";
import { AlertTriangle, Fuel, Loader2 } from "lucide-react";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { FilterMultiSelect } from "@/components/ui/filters";
import { LoadingButton } from "@/components/ui/LoadingButton";
import type { FuelAdvancePeriod } from "@/lib/api/settings";
import {
  useFuelAdvanceVehicles,
  useSettings,
  useUpdateSettings,
} from "@/lib/hooks/useSettings";

function dateTimeLabel(value: string) {
  return new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Lúc đổi trạng thái bật/tắt gần nhất. Đang bật: đầu chuỗi khoảng liền nhau
 * (đổi xe đóng rồi mở khoảng mới ngay, không tính là tắt). Đang tắt: lúc tắt.
 */
function changedAt(periods: FuelAdvancePeriod[]) {
  const index = periods.findIndex((period) => period.to === null);
  if (index < 0)
    return periods.reduce<string | null>(
      (latest, period) =>
        period.to && (!latest || period.to > latest) ? period.to : latest,
      null,
    );
  let start = index;
  while (start > 0 && periods[start - 1].to === periods[start].from) start--;
  return periods[start].from;
}

function sameValues(a: string[], b: string[]) {
  return a.length === b.length && a.every((value) => b.includes(value));
}

/**
 * Phiếu xăng Kho HN của các xe được chọn trừ vào tiền ứng xăng (bật) hay mọi
 * phiếu xăng vào Approval tuần (tắt). Bật/tắt và đổi xe áp dụng theo ngày giờ
 * đổ từ lúc lưu; phiếu trước đó giữ luồng cũ.
 */
function FuelAdvanceCard() {
  const { data: settings, isLoading } = useSettings();
  const { data: vehicles = [] } = useFuelAdvanceVehicles();
  const update = useUpdateSettings();
  const periods = settings?.fuelAdvancePeriods ?? [];
  const enabled = periods.some((period) => period.to === null);
  const since = changedAt(periods);
  const savedIds = settings?.fuelAdvanceVehicleIds ?? null;
  // Chưa chọn xe (mặc định cũ: mọi xe Kho HN): tick sẵn mọi xe đang dùng.
  const savedValues = savedIds
    ? savedIds.map(String)
    : vehicles.filter((vehicle) => vehicle.isActive).map((v) => String(v.id));
  const [draft, setDraft] = useState<string[] | null>(null);
  const selected = draft ?? savedValues;
  const dirty = draft !== null && !sameValues(draft, savedValues);
  const busy = isLoading || !settings || update.isPending;

  const vehicleLabel = (id: number) => {
    const vehicle = vehicles.find((item) => item.id === id);
    if (!vehicle) return `Xe #${id}`;
    return vehicle.isActive ? vehicle.label : `${vehicle.label} (ngừng dùng)`;
  };
  const vehiclesText = (ids: number[] | null) =>
    ids ? ids.map(vehicleLabel).join(", ") : "Tất cả xe Kho HN";
  const options = vehicles.map((vehicle) => ({
    value: String(vehicle.id),
    label: vehicle.isActive ? vehicle.label : `${vehicle.label} (ngừng dùng)`,
  }));

  const handleToggle = async () => {
    if (busy) return;
    const next = !enabled;
    if (next && !selected.length)
      return toast.error("Chọn ít nhất 1 xe trước khi bật");
    const result = await Swal.fire({
      title: next ? "Bật trừ tiền ứng xăng?" : "Tắt trừ tiền ứng xăng?",
      text: next
        ? `Phiếu xăng có ngày giờ đổ từ bây giờ của ${selected.length} xe đã chọn sẽ trừ vào tiền ứng xăng, không vào Approval tuần. Xe khác vẫn vào Approval tuần. Phiếu đổ trước lúc bật giữ nguyên.`
        : "Mọi phiếu xăng Kho HN có ngày giờ đổ từ bây giờ sẽ vào Approval tuần như phiếu chi kho khác, không trừ tiền ứng xăng. Phiếu đổ trước lúc tắt vẫn trừ tiền ứng.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: next ? "Bật" : "Tắt",
      cancelButtonText: "Hủy",
      confirmButtonColor: "var(--dt-color-primary)",
    });
    if (!result.isConfirmed) return;
    update.mutate(
      next
        ? {
            fuelAdvanceEnabled: true,
            fuelAdvanceVehicleIds: selected.map(Number),
          }
        : { fuelAdvanceEnabled: false },
      { onSuccess: () => setDraft(null) },
    );
  };

  const handleSaveVehicles = async () => {
    if (busy || !selected.length) return;
    if (enabled) {
      const result = await Swal.fire({
        title: "Đổi xe trừ tiền ứng xăng?",
        text: "Áp dụng cho phiếu có ngày giờ đổ từ bây giờ: xe được chọn trừ vào tiền ứng xăng, xe bỏ chọn vào Approval tuần. Phiếu đổ trước đó giữ nguyên.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Lưu",
        cancelButtonText: "Hủy",
        confirmButtonColor: "var(--dt-color-primary)",
      });
      if (!result.isConfirmed) return;
    }
    update.mutate(
      { fuelAdvanceVehicleIds: selected.map(Number) },
      { onSuccess: () => setDraft(null) },
    );
  };

  return (
    <div className="bg-white rounded-lg border p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              enabled ? "bg-brand-soft" : "bg-gray-100"
            }`}>
            <Fuel
              className={`w-6 h-6 ${enabled ? "text-brand" : "text-gray-400"}`}
            />
          </div>
          <div>
            <h2 className="text-lg font-semibold">
              Phiếu xăng Kho HN trừ vào tiền ứng xăng
            </h2>
            <p className="text-sm text-gray-500 max-w-2xl">
              {enabled
                ? `Đang bật${since ? ` từ ${dateTimeLabel(since)}` : ""} — Phiếu xăng của xe được chọn đủ 2 tick trừ vào tiền ứng xăng, không vào Approval tuần; xe khác vào Approval tuần`
                : `Đã tắt${since ? ` từ ${dateTimeLabel(since)}` : ""} — Mọi phiếu xăng Kho HN vào Approval tuần như phiếu chi kho khác`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleToggle()}
          disabled={busy}
          title={enabled ? "Tắt trừ tiền ứng xăng" : "Bật trừ tiền ứng xăng"}
          className={`shrink-0 relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
            enabled
              ? "bg-brand focus:ring-brand"
              : "bg-gray-300 focus:ring-gray-400"
          } ${busy ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
          {update.isPending ? (
            <Loader2 className="absolute left-1/2 -translate-x-1/2 w-4 h-4 text-white animate-spin" />
          ) : (
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                enabled ? "translate-x-7" : "translate-x-1"
              }`}
            />
          )}
        </button>
      </div>

      <div className="mt-4">
        <label className="mb-2 block text-sm font-medium text-gray-700">
          Xe áp dụng (Kho Hà Nội)
        </label>
        <div className="flex items-center gap-2">
          <div className="w-full max-w-md">
            <FilterMultiSelect
              size="form"
              options={options}
              values={selected}
              onChange={setDraft}
              placeholder="Chọn xe"
              searchPlaceholder="Tìm xe..."
              multiLabel={(count) => `${count} xe`}
            />
          </div>
          <LoadingButton
            onClick={() => void handleSaveVehicles()}
            loading={update.isPending}
            disabled={!dirty || !selected.length || busy}
            className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-40">
            Lưu
          </LoadingButton>
        </div>
        {selected.length ? (
          <p className="mt-1 text-xs text-gray-500">
            {enabled
              ? "Chỉ xe được chọn trừ tiền ứng xăng; xe khác, kể cả xe thêm sau, vào Approval tuần. Đổi xe áp dụng từ lúc lưu."
              : "Danh sách xe dùng khi bật lại công tắc."}
            {enabled &&
              !savedIds &&
              " Chưa chọn xe: đang áp dụng cho mọi xe Kho HN."}
          </p>
        ) : (
          <p className="mt-1 text-xs text-red-600">Chọn ít nhất 1 xe.</p>
        )}
      </div>

      <div className="mt-4 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
        <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <p className="text-sm text-amber-700">
          Bật/tắt và đổi xe chỉ áp dụng cho phiếu có ngày giờ đổ từ lúc lưu.
          Phiếu đổ trước đó giữ nguyên luồng cũ. Đơn ứng xăng (PHIẾU CHI) và
          khoản ứng nhập tay vẫn cộng vào tiền ứng khi đang tắt.
        </p>
      </div>

      {periods.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-medium text-gray-700">
            Các khoảng trừ tiền ứng xăng
          </h3>
          <ul className="divide-y rounded-lg border text-sm">
            {[...periods].reverse().map((period) => (
              <li
                key={period.from}
                className="flex items-start justify-between gap-4 px-4 py-2.5">
                <div className="min-w-0">
                  <div className="text-gray-700">
                    {dateTimeLabel(period.from)} →{" "}
                    {period.to ? dateTimeLabel(period.to) : "nay"}
                  </div>
                  <div className="text-xs text-gray-500">
                    {vehiclesText(period.vehicleIds)}
                  </div>
                </div>
                {period.to ? (
                  <span className="shrink-0 px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                    Đã kết thúc
                  </span>
                ) : (
                  <span className="shrink-0 px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
                    Đang bật
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function InternalFinanceSettingsPage() {
  return (
    <PagePermissionGuard resource="settings" action="update">
      <div className="flex flex-col h-full">
        <div className="p-6 border-b bg-white">
          <h1 className="text-2xl font-bold">Tài chính nội bộ</h1>
          <p className="text-gray-600 mt-1">
            Cách tính các khoản chi kho trong Tài chính nội bộ.
          </p>
        </div>
        <div className="p-6 space-y-6">
          <FuelAdvanceCard />
        </div>
      </div>
    </PagePermissionGuard>
  );
}
