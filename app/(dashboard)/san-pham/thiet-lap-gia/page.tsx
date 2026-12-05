"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { usePriceBooks } from "@/lib/hooks/usePriceBooks";
import {
  PriceBookSidebar,
  type PriceBookFilters,
} from "@/components/price-books/PriceBookSidebar";
import { PriceBookTable } from "@/components/price-books/PriceBookTable";
import { PriceBookForm } from "@/components/price-books/PriceBookForm";
import { PriceBookProductSelector } from "@/components/price-books/PriceBookProductSelector";
import { useBranchStore } from "@/lib/store/branch";
import { PriceBookImportModal } from "@/components/price-books/PriceBookImportModal";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { PriceBook } from "@/lib/api";

export default function PriceBooksPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Init từ URL (lazy) — survive reload
  const [selectedPriceBookIds, setSelectedPriceBookIds] = useState<number[]>(
    () => {
      const raw = searchParams.get("priceBookIds");
      if (raw === null) return [0]; // default lần đầu vào trang
      if (raw === "" || raw === "none") return []; // deselect tất cả
      return raw
        .split(",")
        .map((s) => parseInt(s, 10))
        .filter((n) => !isNaN(n));
    }
  );

  // Bộ lọc chọn nhiều: URL lặp key (?parentName=A&parentName=B) nên link cũ
  // chỉ có 1 giá trị vẫn đọc được.
  const [filters, setFilters] = useState<PriceBookFilters>(() => {
    const f: PriceBookFilters = {};
    const parents = searchParams.getAll("parentName").filter(Boolean);
    const middles = searchParams.getAll("middleName").filter(Boolean);
    const children = searchParams.getAll("childName").filter(Boolean);
    const brands = searchParams
      .getAll("tradeMarkId")
      .map((s) => parseInt(s, 10))
      .filter((n) => !isNaN(n));
    const stocks = searchParams.getAll("stockStatus").filter(Boolean);
    if (parents.length) f.parentNames = parents;
    if (middles.length) f.middleNames = middles;
    if (children.length) f.childNames = children;
    if (brands.length) f.tradeMarkIds = brands;
    if (stocks.length) f.stockStatuses = stocks;
    return f;
  });

  const [formState, setFormState] = useState<{
    open: boolean;
    priceBook: PriceBook | null;
  }>({ open: false, priceBook: null });
  const [showProductSelector, setShowProductSelector] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const { selectedBranch } = useBranchStore();

  const { data: priceBooksData } = usePriceBooks({
    branchId: selectedBranch?.id,
    limit: 1000,
  });

  // Sync state → URL
  useEffect(() => {
    const params = new URLSearchParams();

    if (selectedPriceBookIds.length === 0) {
      // Deselect tất cả → "none" để phân biệt với "lần đầu vào trang"
      params.set("priceBookIds", "none");
    } else if (!(
      selectedPriceBookIds.length === 1 && selectedPriceBookIds[0] === 0
    )) {
      // Mặc định [0] (Bảng giá chung) → bỏ qua param cho URL gọn
      params.set("priceBookIds", selectedPriceBookIds.join(","));
    }

    filters.parentNames?.forEach((v) => params.append("parentName", v));
    filters.middleNames?.forEach((v) => params.append("middleName", v));
    filters.childNames?.forEach((v) => params.append("childName", v));
    filters.tradeMarkIds?.forEach((v) =>
      params.append("tradeMarkId", String(v))
    );
    filters.stockStatuses?.forEach((v) => params.append("stockStatus", v));

    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [selectedPriceBookIds, filters, pathname, router]);

  const allPriceBooks = [
    { id: 0, name: "Bảng giá chung" },
    ...(priceBooksData?.data || []),
  ];

  const selectedPriceBooks = allPriceBooks.filter((pb) =>
    selectedPriceBookIds.includes(pb.id)
  );

  const handleFiltersChange = useCallback((newFilters: PriceBookFilters) => {
    setFilters(newFilters);
  }, []);

  return (
    <PagePermissionGuard resource="price_books" action="view">
      <div
        className="flex h-full border-t"
        style={{ borderColor: "var(--dt-border)" }}>
        <PriceBookSidebar
          priceBooks={priceBooksData?.data}
          selectedIds={selectedPriceBookIds}
          onSelectedIdsChange={setSelectedPriceBookIds}
          onCreateNew={() => setFormState({ open: true, priceBook: null })}
          onEditPriceBook={(pb) => setFormState({ open: true, priceBook: pb })}
          onFiltersChange={handleFiltersChange}
          initialFilters={filters}
        />

        <PriceBookTable
          selectedPriceBooks={selectedPriceBooks}
          onAddProducts={() => setShowProductSelector(true)}
          onCreateNew={() => setFormState({ open: true, priceBook: null })}
          onEditPriceBook={(pb) => setFormState({ open: true, priceBook: pb })}
          onImportClick={() => setShowImportModal(true)}
          filters={filters}
          branchId={selectedBranch?.id}
        />
      </div>

      {formState.open && (
        <PriceBookForm
          priceBook={formState.priceBook}
          onClose={() => setFormState({ open: false, priceBook: null })}
          onSuccess={() => setFormState({ open: false, priceBook: null })}
        />
      )}

      {showProductSelector && selectedPriceBooks.length > 0 && (
        <PriceBookProductSelector
          priceBookId={selectedPriceBooks[0].id}
          onClose={() => setShowProductSelector(false)}
        />
      )}

      {showImportModal && (
        <PriceBookImportModal onClose={() => setShowImportModal(false)} />
      )}
    </PagePermissionGuard>
  );
}
