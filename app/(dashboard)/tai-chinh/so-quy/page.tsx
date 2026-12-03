"use client";

import { useState, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CashFlowsTable } from "@/components/cashflows/CashFlowsTable";
import { CashFlowsSidebar } from "@/components/cashflows/CashFlowsSidebar";
import { CashFlowsMobileView } from "@/components/cashflows/CashFlowsMobileView";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { useIsClient, useIsMobile } from "@/lib/hooks/useIsMobile";
import type { CashFlowQueryParams } from "@/lib/types/cashflow";

export default function SoQuyPage() {
  // Điện thoại dùng giao diện riêng, giống trang Hóa đơn.
  const isMobile = useIsMobile(768);
  const mounted = useIsClient();

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const codeParam = searchParams.get("Code");

  const [filters, setFilters] = useState<CashFlowQueryParams>(() =>
    codeParam ? { code: [codeParam] } : {}
  );
  const handleFiltersChange = useCallback(
    (newFilters: CashFlowQueryParams) => {
      if (codeParam) {
        // Khi đang filter theo code: bỏ qua toàn bộ sidebar filters
        // để queryKey không thay đổi, tránh React Query refetch gây mất data
        setFilters({ code: [codeParam] });
        return;
      }
      setFilters(newFilters);
    },
    [codeParam]
  );

  // Mobile: người dùng tự tìm thì bỏ ?Code= khỏi URL (giống trang Hóa đơn).
  const clearCodeParam = useCallback(() => {
    if (!codeParam) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("Code");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }, [codeParam, pathname, router, searchParams]);

  return (
    <PagePermissionGuard resource="cash_flows" action="view">
      {!mounted ? (
        <div className="flex items-center justify-center h-full">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand" />
        </div>
      ) : isMobile ? (
        <div className="h-full">
          {/* Không đặt key theo ?Code=: bỏ mã khỏi URL khi gõ tìm sẽ không
              dựng lại view (mất chữ vừa gõ); view tự giữ chế độ "mở bằng link". */}
          <CashFlowsMobileView
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onClearCode={clearCodeParam}
          />
        </div>
      ) : (
        <div
          className="flex h-full min-h-0 border-t"
          style={{ borderColor: "var(--dt-border)" }}>
          <CashFlowsSidebar
            filters={filters}
            onFiltersChange={handleFiltersChange}
          />
          <CashFlowsTable filters={filters} />
        </div>
      )}
    </PagePermissionGuard>
  );
}
