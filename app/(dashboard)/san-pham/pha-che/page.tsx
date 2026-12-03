"use client";

import { useCallback, useMemo, useState } from "react";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { RecipesSidebar } from "@/components/recipes/RecipesSidebar";
import { RecipesTable } from "@/components/recipes/RecipesTable";
import { RecipeQueryParams } from "@/lib/api/recipes";
import { usePageSize } from "@/lib/hooks/usePageSize";

export default function RecipesPage() {
  const [limit, setLimit] = usePageSize("recipesPageSize");
  const [filters, setFilters] = useState<RecipeQueryParams & { page: number }>({
    page: 1,
    orderBy: "updatedAt",
    orderDirection: "desc",
  });
  // Số dòng/trang nhớ riêng (usePageSize), luôn đè lên giá trị limit trong bộ lọc.
  const tableFilters = useMemo(() => ({ ...filters, limit }), [filters, limit]);
  const update = useCallback((value: RecipeQueryParams & { page: number; limit: number }) => setFilters(value), []);

  return (
    <PagePermissionGuard resource="recipes" action="view">
      <div className="flex h-full min-h-0 w-full min-w-0 flex-col border-t md:flex-row" style={{ borderColor: "var(--dt-border)" }}>
        <RecipesSidebar filters={tableFilters} onChange={update} />
        <RecipesTable filters={tableFilters} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} onLimitChange={(next) => { setLimit(next); setFilters((current) => ({ ...current, page: 1 })); }} />
      </div>
    </PagePermissionGuard>
  );
}
