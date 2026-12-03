"use client";

import { useState, useCallback, useMemo } from "react";
import { FactoriesSidebar } from "@/components/factories/FactoriesSidebar";
import { FactoriesTable } from "@/components/factories/FactoriesTable";
import { FactoryQueryParams } from "@/lib/api/factories";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { usePageSize } from "@/lib/hooks/usePageSize";

export default function FactoriesPage() {
  const [limit, setLimit] = usePageSize("factoriesPageSize");
  const [filters, setFilters] = useState<FactoryQueryParams & { page: number }>({ page: 1, orderBy: "name", orderDirection: "asc" });
  // Số dòng/trang nhớ riêng (usePageSize), luôn đè lên giá trị limit trong bộ lọc.
  const tableFilters = useMemo(() => ({ ...filters, limit }), [filters, limit]);
  const handleFiltersChange = useCallback((newFilters: FactoryQueryParams & { page: number; limit: number }) => setFilters(newFilters), []);
  return (
    <PagePermissionGuard resource="factories" action="view">
      <div className="flex h-full border-t" style={{ borderColor: "var(--dt-border)" }}>
        <FactoriesSidebar filters={tableFilters} onFiltersChange={handleFiltersChange} />
        <FactoriesTable
          filters={tableFilters}
          onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
          onLimitChange={(next) => {
            setLimit(next);
            setFilters((current) => ({ ...current, page: 1 }));
          }}
        />
      </div>
    </PagePermissionGuard>
  );
}
