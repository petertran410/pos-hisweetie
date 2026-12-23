"use client";

import { useMemo, useState } from "react";
import {
  FilterMultiSelect,
  FilterSearchableSelect,
} from "@/components/ui/filters";
import {
  DEBT_STATE_OPTIONS,
  DEBT_STATUS_OPTIONS,
  KEY_CUSTOMER_OPTIONS,
  type DebtStatusFilter,
  type SalesScopeFilters,
} from "@/lib/api/analytics-reports";
import type {
  KdCustomerOption,
  KdOptions,
} from "@/lib/api/analytics-kinh-doanh";
import {
  useKdCustomerSearch,
  useKdOptions,
  useKdSelectedCustomers,
} from "@/lib/hooks/useAnalyticsKinhDoanh";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import { formatNumber } from "@/lib/utils";

/** Số công nợ của khách lấy theo quyền báo cáo Công nợ khách hàng. */
export const DEBT_PERM = "reports:customer_debt";

/**
 * Hàng ô lọc khách / người bán có ở mọi trang Kinh Doanh (thanh lọc KdFilterBar, KhFilterBar,
 * DlclFilterBar): Nhóm khách hàng, Khách key, Khách hàng, Người bán, Công nợ, Tình trạng nợ.
 */
export function SalesScopeRow({
  filters,
  onChange,
}: {
  filters: SalesScopeFilters;
  onChange: (patch: SalesScopeFilters) => void;
}) {
  const { data: kd } = useKdOptions();
  const canDebt = useReportAccess().has(DEBT_PERM);
  /** Mảng rỗng → bỏ tham số. */
  const ids = (vals: string[]) => (vals.length ? vals.map(Number) : undefined);

  return (
    <div
      className={`grid gap-2.5 grid-cols-2 ${canDebt ? "md:grid-cols-3 xl:grid-cols-6" : "md:grid-cols-4"}`}>
      <FilterMultiSelect
        options={(kd?.customerGroups ?? []).map((g) => ({
          value: String(g.id),
          label: g.name,
        }))}
        values={(filters.customerGroupIds ?? []).map(String)}
        onChange={(vals) => onChange({ customerGroupIds: ids(vals) })}
        placeholder="Nhóm khách hàng: Tất cả"
        searchPlaceholder="Tìm nhóm khách hàng..."
        multiLabel={(n) => `${n} nhóm khách hàng`}
      />
      <FilterSearchableSelect
        options={KEY_CUSTOMER_OPTIONS}
        value={filters.keyCustomer ?? ""}
        onChange={(v) =>
          onChange({
            keyCustomer: (v || undefined) as SalesScopeFilters["keyCustomer"],
          })
        }
        placeholder="Khách key: Tất cả"
      />
      <CustomerSelect
        values={filters.customerIds}
        keyCustomer={filters.keyCustomer}
        onChange={(customerIds) => onChange({ customerIds })}
      />
      <FilterMultiSelect
        options={(kd?.sellers ?? []).map((s) => ({
          value: String(s.id),
          label: s.name,
          hint: s.code ?? undefined,
        }))}
        values={(filters.sellerIds ?? []).map(String)}
        onChange={(vals) => onChange({ sellerIds: ids(vals) })}
        placeholder="Người bán: Tất cả"
        searchPlaceholder="Tìm người bán..."
        multiLabel={(n) => `${n} người bán`}
      />
      {canDebt && (
        <FilterSearchableSelect
          options={DEBT_STATE_OPTIONS}
          value={filters.debtState ?? ""}
          onChange={(v) => {
            const debtState = (v ||
              undefined) as SalesScopeFilters["debtState"];
            // "Không nợ" không đi cùng tình trạng nợ → bỏ chọn tình trạng.
            onChange(
              debtState === "none"
                ? { debtState, debtStatus: undefined }
                : { debtState },
            );
          }}
          placeholder="Công nợ: Tất cả"
        />
      )}
      {canDebt && (
        <FilterMultiSelect
          options={DEBT_STATUS_OPTIONS}
          values={filters.debtStatus ?? []}
          onChange={(vals) =>
            onChange(
              vals.length
                ? {
                    debtStatus: vals as DebtStatusFilter[],
                    debtState:
                      filters.debtState === "none"
                        ? undefined
                        : filters.debtState,
                  }
                : { debtStatus: undefined },
            )
          }
          placeholder="Tình trạng nợ: Tất cả"
          multiLabel={(n) => `${n} tình trạng nợ`}
        />
      )}
    </div>
  );
}

const toOption = (c: KdCustomerOption) => ({
  value: String(c.id),
  label: c.name,
  hint: c.code,
});

/**
 * Ô chọn đích danh khách: tìm theo tên / mã / SĐT, mỗi khách 1 dòng (tài khoản chính + phụ).
 * Đang chọn "Chỉ khách key" / "Chỉ khách thường" → chỉ liệt kê khách loại đó. Chưa gõ gì thì các
 * khách đang chọn đứng đầu danh sách để bỏ chọn.
 */
function CustomerSelect({
  values,
  keyCustomer,
  onChange,
}: {
  values?: number[];
  keyCustomer: SalesScopeFilters["keyCustomer"];
  onChange: (ids?: number[]) => void;
}) {
  const [search, setSearch] = useState<string | null>(null);
  const selected = useKdSelectedCustomers(values);
  const { rows, total, searching, isError } = useKdCustomerSearch(
    search,
    keyCustomer,
  );
  const options = useMemo(() => {
    if (search?.trim()) return rows.map(toOption);
    const top = (selected ?? []).filter((c) => values?.includes(c.id));
    const ids = new Set(top.map((c) => c.id));
    return [...top, ...rows.filter((c) => !ids.has(c.id))].map(toOption);
  }, [search, rows, selected, values]);
  const more = total - rows.length;

  return (
    <FilterMultiSelect
      options={options}
      values={(values ?? []).map(String)}
      onChange={(vals) => onChange(vals.length ? vals.map(Number) : undefined)}
      placeholder="Khách hàng: Tất cả"
      searchPlaceholder="Tìm tên, mã, SĐT khách..."
      multiLabel={(n) => `${n} khách hàng`}
      panelWidth={380}
      onSearch={setSearch}
      emptyText={
        isError
          ? "Không tải được danh sách khách"
          : searching
            ? "Đang tìm..."
            : undefined
      }
      footnote={
        more > 0
          ? `Còn ${formatNumber(more)} khách, gõ tên hoặc mã để tìm`
          : undefined
      }
    />
  );
}

/** Bộ lọc khách / người bán đang chọn dạng [mục, giá trị] cho sheet "Bộ lọc" của file Excel. */
export function salesScopeInfo(
  f: SalesScopeFilters,
  options?: KdOptions,
  customers?: KdCustomerOption[],
): [string, string | undefined][] {
  const names = (ids?: number[], list?: { id: number; name: string }[]) =>
    ids?.map((id) => list?.find((x) => x.id === id)?.name ?? id).join(", ");
  const label = (
    v: string | undefined,
    list: { value: string; label: string }[],
  ) => list.find((o) => o.value === v)?.label;
  return [
    ["Nhóm khách hàng", names(f.customerGroupIds, options?.customerGroups)],
    ["Khách key", label(f.keyCustomer, KEY_CUSTOMER_OPTIONS)],
    [
      "Khách hàng",
      f.customerIds
        ?.map((id) => {
          const c = customers?.find((x) => x.id === id);
          return c ? `${c.code} - ${c.name}` : id;
        })
        .join(", "),
    ],
    ["Người bán", names(f.sellerIds, options?.sellers)],
    ["Công nợ", label(f.debtState, DEBT_STATE_OPTIONS)],
    [
      "Tình trạng nợ",
      f.debtStatus?.map((s) => label(s, DEBT_STATUS_OPTIONS)).join(", "),
    ],
  ];
}
