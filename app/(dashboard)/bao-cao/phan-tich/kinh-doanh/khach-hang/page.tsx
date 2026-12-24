"use client";

import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AnalyticsReportShell } from "@/components/reports/analytics/AnalyticsReportShell";
import { usePrefetchKdPivot } from "@/components/reports/analytics/kinh-doanh/KdPivot";
import { ChurnSection } from "@/components/reports/analytics/kinh-doanh/ChurnSection";
import { CustomerProfitPanel } from "@/components/reports/analytics/kinh-doanh/CustomerProfitPanel";
import {
  AccountSection,
  type AccountGroupTab,
} from "@/components/reports/analytics/kinh-doanh/AccountSection";
import {
  AXIS_OPTIONS,
  DemandSection,
  DETAIL_PIVOT_REGION,
  DETAIL_PIVOT_WEEK,
  DetailSection,
  OverviewSection,
  RegionSection,
  RepeatSection,
} from "@/components/reports/analytics/kinh-doanh/CustomerSections";
import { LermaoPage } from "@/components/reports/analytics/khach-hang-dlcl/LermaoPage";
import { MutLermaoPage } from "@/components/reports/analytics/khach-hang-dlcl/MutLermaoPage";
import { BoduoPage } from "@/components/reports/analytics/khach-hang-dlcl/BoduoPage";
import { PhuongHoangPage } from "@/components/reports/analytics/khach-hang-dlcl/PhuongHoangPage";
import { BienThuongMaiPage } from "@/components/reports/analytics/khach-hang-dlcl/BienThuongMaiPage";
import { XuatDataPage } from "@/components/reports/analytics/khach-hang-dlcl/XuatDataPage";
import {
  KhNewCustomersTab,
  KhRetentionTab,
  KhWeeklyTab,
} from "@/components/reports/analytics/khach-hang/KhTabs";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import {
  KdFilterBar,
  type KdFilterKey,
} from "@/components/reports/analytics/kinh-doanh/KdFilterBar";
import {
  ErrorBox,
  Skeleton,
  UpdatedAt,
  ViewTabs,
} from "@/components/reports/analytics/kinh-doanh/KdUi";
import type { AnalyticsAxis } from "@/lib/api/analytics-reports";
import type {
  CustomerSection,
  KdFilters,
} from "@/lib/api/analytics-kinh-doanh";
import { useKdCustomer, useKdOptions } from "@/lib/hooks/useAnalyticsKinhDoanh";
import { AnalyticsSelect } from "@/components/reports/analytics/shared/AnalyticsSelect";

/** Tab của trang: mục của API Kinh Doanh + các trang chuyển từ Phân tích › Khách Hàng. */
type Tab =
  | CustomerSection
  | "vip"
  | "key"
  | "newCustomers"
  | "bienThuongMai"
  | "xuatData";

const SECTIONS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Tất Cả" },
  { key: "region", label: "Vùng" },
  { key: "detail", label: "Chi Tiết" },
  { key: "vip", label: "VIP" },
  { key: "key", label: "Key PerSale" },
  { key: "newCustomers", label: "Khách Mới" },
  { key: "repeat", label: "Repeat Customer" },
  { key: "churn", label: "Churn Customer" },
  { key: "demand", label: "Demand" },
  { key: "accounts", label: "Theo Dõi Nhóm Khách" },
  { key: "lermao", label: "ĐLCL Lermao" },
  { key: "mutLermao", label: "ĐLCL Mứt Lermao" },
  { key: "boduo", label: "ĐLCL Boduo" },
  { key: "phuongHoang", label: "ĐLCL Phượng Hoàng" },
  { key: "bienThuongMai", label: "Biên Thương Mại" },
  { key: "xuatData", label: "Xuất Data (> 12 tháng)" },
];

// Các tab dùng trang có sẵn của Phân tích › Khách Hàng (tự giữ bộ lọc riêng).
const KH_TABS: Partial<Record<Tab, () => React.JSX.Element>> = {
  vip: () => <KhWeeklyTab kind="vip" />,
  key: () => <KhWeeklyTab kind="key" />,
  newCustomers: KhNewCustomersTab,
  lermao: LermaoPage,
  mutLermao: MutLermaoPage,
  boduo: BoduoPage,
  phuongHoang: PhuongHoangPage,
  bienThuongMai: BienThuongMaiPage,
  xuatData: XuatDataPage,
};
/** Số liệu các tab trên lấy từ API Phân tích › Khách Hàng → cần quyền xem báo cáo đó. */
const CUSTOMER_PERM = "reports:analytics_customer";
/** Giá vốn / lợi nhuận lấy từ API Quản Trị. */
const PROFIT_PERM = "reports:analytics_management";

const FILTERS: KdFilterKey[] = [
  "months",
  "metric",
  // Loại hàng chọn ở "Phạm vi loại hàng" (chọn nhiều) — không thêm ô "Loại hàng" chọn 1, không có
  // nút Hàng chính / Mọi loại hàng và Bỏ / Gồm nội bộ (luôn bỏ nội bộ).
  "representatives",
  "productTypes",
  "brands",
  "categories",
  "products",
];

/** Theo Dõi Nhóm Khách: nhóm khách chọn bằng tab con, không có "Tính toán bởi". */
const ACCOUNT_FILTERS = FILTERS.filter(
  // Người đại diện: mục có ô lọc riêng trong bảng (lọc ngay, giữ cặp tài khoản).
  (k) => k !== "metric" && k !== "representatives",
);
/** Khoá tab con trên URL từ tên nhóm: "Khách buôn" → "buon". */
const groupKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/^khach\s+/, "")
    .trim()
    .replace(/\s+/g, "-");

const isTab = (v: string | null): v is Tab =>
  !!v && SECTIONS.some((s) => s.key === v);

const NeedCustomerPerm = () => (
  <div
    className="dt-panel p-8 text-center text-[13px]"
    style={{ color: "var(--dt-text-muted)" }}>
    Mục này dùng số liệu của báo cáo Phân tích - Khách hàng — cần quyền xem báo
    cáo đó.
  </div>
);

// Phân tích › Kinh Doanh › Khách Hàng (gộp báo cáo Phân tích › Khách Hàng).
export default function Page() {
  return (
    <Suspense>
      <CustomerPage />
    </Suspense>
  );
}

function CustomerPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tabParam = params.get("tab");
  const section: Tab = isTab(tabParam) ? tabParam : "overview";
  const setSection = (t: Tab) =>
    router.replace(t === "overview" ? pathname : `${pathname}?tab=${t}`, {
      scroll: false,
    });

  const [filters, setFilters] = useState<KdFilters>({
    year: new Date().getFullYear(),
    metric: "amount",
    axis: "month",
  });
  const [unit, setUnit] = useState<"base" | "bulk">("bulk");
  const [demandCustomer, setDemandCustomer] = useState("");
  const { data: options } = useKdOptions();
  // Theo Dõi Nhóm Khách: tab con Khách buôn / chuỗi / lẻ (customer_groups), giữ trên URL (?view=).
  const groupTabs: AccountGroupTab[] = (options?.customerTypeGroups ?? []).map(
    (g) => ({ key: groupKey(g.name), label: g.name, id: g.id }),
  );
  const viewParam = params.get("view");
  const accountGroup =
    groupTabs.find((g) => g.key === viewParam) ?? groupTabs[0];
  const accountGroupId = accountGroup?.id;
  const setAccountGroup = (key: string) =>
    router.replace(`${pathname}?tab=accounts&view=${key}`, { scroll: false });
  const { has } = useReportAccess();
  const canCustomer = has(CUSTOMER_PERM);
  const canProfit = has(PROFIT_PERM);
  const isChurn = section === "churn";
  const isAccounts = section === "accounts";
  const KhTab = KH_TABS[section];
  const kdSection = KhTab ? undefined : (section as CustomerSection);
  const q = useKdCustomer(
    isAccounts
      ? {
          ...filters,
          customerGroupId: accountGroupId,
          representatives: undefined,
        }
      : filters,
    kdSection ?? "overview",
    section === "demand"
      ? { unit, demandCustomer: demandCustomer || undefined }
      : undefined,
    !isChurn && !KhTab && (!isAccounts || !!accountGroupId),
  );
  const data = q.data && q.data.section === section ? q.data : undefined;
  // Mục Chi Tiết: 2 bảng pivot tải song song với số liệu chính.
  usePrefetchKdPivot(filters, DETAIL_PIVOT_REGION, section === "detail");
  usePrefetchKdPivot(filters, DETAIL_PIVOT_WEEK, section === "detail");

  const axisSeg = (
    <div className="dt-seg dt-seg-sm">
      {AXIS_OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          data-on={(filters.axis ?? "month") === o.key}
          onClick={() =>
            setFilters((f) => ({ ...f, axis: o.key as AnalyticsAxis }))
          }>
          {o.label}
        </button>
      ))}
    </div>
  );

  const kdBody = (
    <>
      <KdFilterBar
        filters={filters}
        onChange={setFilters}
        show={isAccounts ? ACCOUNT_FILTERS : FILTERS}
        strip={
          isAccounts
            ? {
                ...filters,
                customerGroupId: accountGroupId,
                representatives: undefined,
              }
            : undefined
        }
      />
      {section === "demand" && (
        <div className="dt-panel p-3 flex flex-wrap items-center gap-3">
          <div className="dt-seg dt-seg-sm">
            {(["bulk", "base"] as const).map((u) => (
              <button
                key={u}
                type="button"
                data-on={unit === u}
                onClick={() => setUnit(u)}>
                {u === "bulk" ? "Thùng" : "Gói"}
              </button>
            ))}
          </div>
          <AnalyticsSelect
            options={(options?.demandCustomers ?? []).map((c) => ({
              value: c.code,
              label: c.name,
            }))}
            value={demandCustomer}
            onChange={setDemandCustomer}
            clearLabel="Khách: Tất cả"
            className="w-72"
          />
        </div>
      )}

      {isChurn ? (
        <ChurnSection filters={filters} />
      ) : isAccounts ? (
        <AccountSection
          filters={filters}
          groups={groupTabs}
          group={accountGroup}
          onGroupChange={setAccountGroup}
          data={data}
          error={q.error}
          isFetching={q.isFetching}
          withProfit={canProfit}
        />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : !data ? (
        <Skeleton />
      ) : !data.period ? (
        <div
          className="dt-panel p-8 text-center text-[13px]"
          style={{ color: "var(--dt-text-muted)" }}>
          Kỳ đã chọn chưa có ngày nào.
        </div>
      ) : (
        <>
          {section === "overview" && (
            <>
              <OverviewSection data={data} axisSeg={axisSeg} />
              {canProfit && <CustomerProfitPanel filters={filters} />}
            </>
          )}
          {section === "region" && (
            <RegionSection data={data} axisSeg={axisSeg} />
          )}
          {section === "detail" && (
            <DetailSection data={data} filters={filters} />
          )}
          {section === "repeat" && <RepeatSection data={data} />}
          {section === "demand" && <DemandSection data={data} />}
          <UpdatedAt at={data.updatedAt} />
        </>
      )}
    </>
  );

  return (
    <AnalyticsReportShell
      report="kinh-doanh"
      right={
        q.isFetching ? (
          <Loader2
            className="w-3.5 h-3.5 animate-spin"
            style={{ color: "var(--dt-text-muted)" }}
          />
        ) : null
      }>
      <ViewTabs value={section} onChange={setSection} options={SECTIONS} />
      {KhTab ? (
        canCustomer ? (
          <KhTab key={section} />
        ) : (
          <NeedCustomerPerm />
        )
      ) : section === "repeat" ? (
        <>
          <div className="text-[13px] font-semibold">
            Tỷ lệ giữ chân khách (khách cha mua cả tháng trước và tháng này)
          </div>
          {canCustomer ? <KhRetentionTab /> : <NeedCustomerPerm />}
          <div className="text-[13px] font-semibold pt-2">
            Theo sale admin phụ trách
          </div>
          {kdBody}
        </>
      ) : (
        kdBody
      )}
    </AnalyticsReportShell>
  );
}
