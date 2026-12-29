"use client";

import { useCallback, useMemo, useState } from "react";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { RecipeMobileFilters, RecipesSidebar, type RecipeFilters } from "@/components/recipes/RecipesSidebar";
import { RecipesTable } from "@/components/recipes/RecipesTable";
import { usePageSize } from "@/lib/hooks/usePageSize";

export default function RecipesPage() {
  const [limit, setLimit] = usePageSize("recipesPageSize");
  const [filters, setFilters] = useState<RecipeFilters>({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const query = useMemo(
    () => ({
      ...filters,
      search: search || undefined,
      page,
      limit,
      orderBy: "updatedAt" as const,
      orderDirection: "desc" as const,
    }),
    [filters, search, page, limit],
  );
  const changeFilters = (next: RecipeFilters) => {
    setFilters(next);
    setPage(1);
  };
  const changeSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  return (
    <PagePermissionGuard resource="recipes" action="view">
      <div className="flex h-full min-h-0 border-t" style={{ borderColor: "var(--dt-border)" }}>
        <div className="hidden md:flex">
          <RecipesSidebar filters={filters} onChange={changeFilters} />
        </div>
        <RecipesTable
          query={query}
          onSearch={changeSearch}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
          onOpenFilters={() => setMobileFiltersOpen(true)}
          activeFilterCount={Object.values(filters).filter(Boolean).length}
        />
      </div>
      {mobileFiltersOpen && (
        <RecipeMobileFilters
          filters={filters}
          onApply={(next) => {
            changeFilters(next);
            setMobileFiltersOpen(false);
          }}
          onClose={() => setMobileFiltersOpen(false)}
        />
      )}
    </PagePermissionGuard>
  );
}
