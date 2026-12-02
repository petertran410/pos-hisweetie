"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import {
  CustomerReportSidebar,
  CustomerMode,
} from "@/components/reports/customer/CustomerReportSidebar";
import { CustomerChartPanel } from "@/components/reports/customer/CustomerChartPanel";
import { CustomerDataPanel } from "@/components/reports/customer/CustomerDataPanel";
import { CustomerSearchContext } from "@/components/reports/customer/CustomerSearchInput";
import { CustomerReportFilters, CustomerViewType } from "@/lib/api/reports";

export default function CustomerReportPage() {
  const [viewType, setViewType] = useState<CustomerViewType>("CustomerBySale");
  const [mode, setMode] = useState<CustomerMode>("chart");
  const [filters, setFilters] = useState<CustomerReportFilters>({});

  const handleFiltersChange = useCallback((f: CustomerReportFilters) => {
    setFilters(f);
  }, []);

  // Ô tìm khách ở thanh tiêu đề bảng / biểu đồ (thay ô ở sidebar).
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const searchCtx = useMemo(
    () => ({
      value: search,
      onChange: (v: string) => {
        setSearch(v);
        if (!v.trim()) setDebouncedSearch("");
      },
    }),
    [search],
  );
  const reportFilters = useMemo(
    () =>
      debouncedSearch ? { ...filters, customerKeyword: debouncedSearch } : filters,
    [filters, debouncedSearch],
  );

  return (
    <CustomerSearchContext.Provider value={searchCtx}>
      <div className="flex flex-1 min-w-0 overflow-hidden">
        <CustomerReportSidebar
          viewType={viewType}
          onViewTypeChange={setViewType}
          mode={mode}
          onModeChange={setMode}
          onFiltersChange={handleFiltersChange}
        />
        {mode === "chart" ? (
          <CustomerChartPanel key={viewType} filters={reportFilters} viewType={viewType} />
        ) : (
          <CustomerDataPanel key={viewType} filters={reportFilters} viewType={viewType} />
        )}
      </div>
    </CustomerSearchContext.Provider>
  );
}
