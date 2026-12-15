"use client";

import { useState } from "react";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import {
  DEFAULT_RECEIPT_FILTERS,
  MisaReceiptSidebar,
  type ReceiptFilters,
} from "@/components/misa-receipt/MisaReceiptSidebar";
import { MisaReceiptTable } from "@/components/misa-receipt/MisaReceiptTable";

export default function SoQuyMisaPage() {
  const [filters, setFilters] = useState<ReceiptFilters>(
    DEFAULT_RECEIPT_FILTERS
  );
  // Điện thoại: bộ lọc thu gọn, bấm "Bộ lọc" mới hiện.
  const [showFilters, setShowFilters] = useState(false);

  return (
    <PagePermissionGuard resource="cashflows_misa" action="view">
      <div
        className="flex flex-col md:flex-row h-full min-h-0 overflow-auto md:overflow-hidden border-t"
        style={{ borderColor: "var(--dt-border)" }}>
        <MisaReceiptSidebar
          filters={filters}
          onChange={setFilters}
          className={showFilters ? "flex" : "hidden md:flex"}
        />
        <MisaReceiptTable
          filters={filters}
          onToggleFilters={() => setShowFilters((v) => !v)}
        />
      </div>
    </PagePermissionGuard>
  );
}
