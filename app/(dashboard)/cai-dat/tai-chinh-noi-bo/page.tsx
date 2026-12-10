"use client";

import { AlertTriangle, Fuel, Loader2 } from "lucide-react";
import Swal from "sweetalert2";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import type { FuelAdvancePeriod } from "@/lib/api/settings";
import { useSettings, useUpdateSettings } from "@/lib/hooks/useSettings";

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

/** Lúc đổi trạng thái gần nhất: đầu khoảng đang mở, hoặc cuối khoảng vừa đóng. */
function changedAt(periods: FuelAdvancePeriod[]) {
  const open = periods.find((period) => period.to === null);
  if (open) return open.from;
  return periods.reduce<string | null>(
    (latest, period) =>
      period.to && (!latest || period.to > latest) ? period.to : latest,
    null,
  );
}

/**
 * Phiếu xăng Kho HN trừ vào tiền ứng xăng (bật) hay vào Approval tuần (tắt).
 * Áp dụng theo ngày giờ đổ từ lúc bấm; phiếu trước đó giữ luồng cũ.
 */
function FuelAdvanceCard() {
  const { data: settings, isLoading } = useSettings();
  const update = useUpdateSettings();
  const periods = settings?.fuelAdvancePeriods ?? [];
  const enabled = periods.some((period) => period.to === null);
  const since = changedAt(periods);
  const busy = isLoading || !settings || update.isPending;

  const handleToggle = async () => {
    if (busy) return;
    const next = !enabled;
    const result = await Swal.fire({
      title: next ? "Bật trừ tiền ứng xăng?" : "Tắt trừ tiền ứng xăng?",
      text: next
        ? "Phiếu xăng Kho HN có ngày giờ đổ từ bây giờ sẽ trừ vào tiền ứng xăng, không vào Approval tuần. Phiếu đổ trước lúc bật giữ nguyên."
        : "Phiếu xăng Kho HN có ngày giờ đổ từ bây giờ sẽ vào Approval tuần như phiếu chi kho khác, không trừ tiền ứng xăng. Phiếu đổ trước lúc tắt vẫn trừ tiền ứng.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: next ? "Bật" : "Tắt",
      cancelButtonText: "Hủy",
      confirmButtonColor: "var(--dt-color-primary)",
    });
    if (!result.isConfirmed) return;
    update.mutate({ fuelAdvanceEnabled: next });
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
                ? `Đang bật${since ? ` từ ${dateTimeLabel(since)}` : ""} — Phiếu xăng Kho HN đủ 2 tick trừ vào tiền ứng xăng, không vào Approval tuần, không chi riêng`
                : `Đã tắt${since ? ` từ ${dateTimeLabel(since)}` : ""} — Phiếu xăng Kho HN vào Approval tuần như phiếu chi kho khác`}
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

      <div className="mt-4 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
        <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <p className="text-sm text-amber-700">
          Bật/tắt chỉ áp dụng cho phiếu có ngày giờ đổ từ lúc bấm. Phiếu đổ
          trước đó giữ nguyên luồng cũ. Đơn ứng xăng (PHIẾU CHI) và khoản ứng
          nhập tay vẫn cộng vào tiền ứng khi đang tắt.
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
                className="flex items-center justify-between gap-4 px-4 py-2.5">
                <span className="text-gray-700">
                  {dateTimeLabel(period.from)} →{" "}
                  {period.to ? dateTimeLabel(period.to) : "nay"}
                </span>
                {period.to ? (
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                    Đã kết thúc
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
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
