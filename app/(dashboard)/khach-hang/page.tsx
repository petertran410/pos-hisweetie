"use client";

import { useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { CustomersSidebar } from "@/components/customers/CustomersSidebar";
import { CustomersTable } from "@/components/customers/CustomersTable";
import { CustomerForm } from "@/components/customers/CustomerForm";
import { CustomerImportModal } from "@/components/customers/CustomerImportModal";
import { ImportDebtPolicyModal } from "@/components/debt-tracking/ImportDebtPolicyModal";
import { CustomersMobileView } from "@/components/customers/CustomersMobileView";
import { CustomerFilters, Customer } from "@/lib/types/customer";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";

export default function CustomersPage() {
  const searchParams = useSearchParams();
  const codeParam = searchParams.get("Code");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showImportDebtModal, setShowImportDebtModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [duplicatingCustomer, setDuplicatingCustomer] =
    useState<Customer | null>(null);
  const [filters, setFilters] = useState<CustomerFilters>(() => ({
    pageSize: 15,
    currentItem: 0,
    orderBy: "createdAt",
    orderDirection: "desc",
    isActive: true,
    ...(codeParam ? { code: codeParam } : {}),
  }));

  // Cùng route nên trang không mount lại khi ?Code= đổi / bị bỏ (vd bấm menu
  // "Danh sách khách hàng") → đồng bộ lại bộ lọc mã khách theo URL
  const [prevCode, setPrevCode] = useState(codeParam);
  if (codeParam !== prevCode) {
    setPrevCode(codeParam);
    setFilters((f) => {
      const next = { ...f, currentItem: 0 };
      delete next.code;
      return codeParam ? { ...next, code: codeParam } : next;
    });
  }

  const handleFiltersChange = useCallback(
    (newFilters: CustomerFilters) => {
      setFilters({
        ...newFilters,
        ...(codeParam ? { code: codeParam } : {}),
      });
    },
    [codeParam]
  );

  return (
    <PagePermissionGuard resource="customers" action="view">
      {/* Desktop (md+) */}
      <div
        className="hidden md:flex h-full border-t"
        style={{ borderColor: "var(--dt-border)" }}>
        <CustomersSidebar
          filters={filters}
          onFiltersChange={handleFiltersChange}
        />
        <CustomersTable
          // mã đổi → bỏ dòng đang mở rộng, tự mở dòng của mã mới
          key={codeParam ?? ""}
          filters={filters}
          onCreateClick={() => setShowCreateForm(true)}
          onEditClick={(customer) => setEditingCustomer(customer)}
          onDuplicateClick={(customer) => setDuplicatingCustomer(customer)}
          onImportClick={() => setShowImportModal(true)}
          onImportDebtClick={() => setShowImportDebtModal(true)}
        />
      </div>

      {/* Mobile (below md = 768px) */}
      <div className="md:hidden h-full">
        <CustomersMobileView
          filters={filters}
          onFiltersChange={handleFiltersChange}
          onCreateClick={() => setShowCreateForm(true)}
          onEditClick={(customer) => setEditingCustomer(customer)}
        />
      </div>

      {showCreateForm && (
        <CustomerForm
          onClose={() => setShowCreateForm(false)}
          onSuccess={() => setShowCreateForm(false)}
        />
      )}

      {editingCustomer && (
        <CustomerForm
          customer={editingCustomer}
          onClose={() => setEditingCustomer(null)}
          onSuccess={() => setEditingCustomer(null)}
        />
      )}

      {duplicatingCustomer && (
        <CustomerForm
          duplicateFrom={duplicatingCustomer}
          onClose={() => setDuplicatingCustomer(null)}
          onSuccess={() => setDuplicatingCustomer(null)}
        />
      )}

      {showImportModal && (
        <CustomerImportModal onClose={() => setShowImportModal(false)} />
      )}

      {showImportDebtModal && (
        <ImportDebtPolicyModal onClose={() => setShowImportDebtModal(false)} />
      )}
    </PagePermissionGuard>
  );
}
