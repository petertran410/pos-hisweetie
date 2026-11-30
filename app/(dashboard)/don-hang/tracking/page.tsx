"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { useCan } from "@/lib/hooks/useCan";
import { useBranchStore } from "@/lib/store/branch";
import { TrackingMapTab } from "@/components/vehicle-tracking/TrackingMapTab";
import { TrackingTripsTab } from "@/components/vehicle-tracking/TrackingTripsTab";
import { TrackingReviewTab } from "@/components/vehicle-tracking/TrackingReviewTab";
import { TrackingConfigTab } from "@/components/vehicle-tracking/TrackingConfigTab";
// Style chung của module (bảng, marker, icon) — nạp ở trang để tab không có bản đồ cũng có
import "@/components/vehicle-tracking/tracking.css";

type Tab = "ban-do" | "chuyen" | "xem-lai" | "cau-hinh";

/** Đơn hàng → Tracking: giám sát hành trình xe giao hàng (GPS VN Track, chuyến từ phiếu loading). */
export default function TrackingPage() {
  const router = useRouter();
  const params = useSearchParams();
  const canManage = useCan("vehicle_tracking", "manage");
  const { selectedBranch } = useBranchStore();
  const branchId = selectedBranch?.id ?? null;
  const tabs = (
    [
      ["ban-do", "Bản đồ", true],
      ["chuyen", "Chuyến", true],
      ["xem-lai", "Xem lại", true],
      ["cau-hinh", "Cấu hình", canManage],
    ] as const
  ).filter(([, , ok]) => ok);
  const requested = params.get("tab") as Tab | null;
  const tab: Tab = tabs.some(([k]) => k === requested) ? requested! : "ban-do";

  return (
    <PagePermissionGuard resource="vehicle_tracking" action="view">
      <div className="flex h-full flex-col gap-3 p-3 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">Tracking</h1>
            <p
              className="text-sm mt-0.5"
              style={{ color: "var(--dt-text-secondary)" }}
            >
              Vị trí xe realtime và hành trình giao hàng theo phiếu loading.
            </p>
          </div>
          <div
            className="dt-seg dt-seg-sm w-fit"
            role="tablist"
            aria-label="Tracking"
          >
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                data-on={tab === key}
                onClick={() =>
                  router.replace(
                    `/don-hang/tracking${key === "ban-do" ? "" : `?tab=${key}`}`,
                  )
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {/* Bản đồ: lấp đầy phần còn lại của màn hình (desktop không cuộn trang); các tab khác cuộn bình thường */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto ${tab === "ban-do" ? "lg:overflow-hidden" : "space-y-4"}`}
        >
          {tab === "ban-do" && <TrackingMapTab branchId={branchId} />}
          {tab === "chuyen" && <TrackingTripsTab branchId={branchId} />}
          {tab === "xem-lai" && <TrackingReviewTab branchId={branchId} />}
          {tab === "cau-hinh" && <TrackingConfigTab branchId={branchId} />}
        </div>
      </div>
    </PagePermissionGuard>
  );
}
