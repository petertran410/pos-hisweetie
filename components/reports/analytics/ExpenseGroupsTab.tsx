"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { FilterSearchableSelect } from "@/components/ui/filters";
import type {
  ExpenseGroupItem,
  ExpenseGroupKey,
} from "@/lib/api/analytics-expense-groups";
import {
  useExpenseGroups,
  useSetExpenseGroup,
} from "@/lib/hooks/useExpenseGroups";
import { formatNumber } from "@/lib/utils";

const UNMAPPED = "unmapped";
const inputCls =
  "w-full border rounded-lg px-2.5 py-1.5 text-[13px] outline-none focus:border-[var(--dt-primary)]";
const iconBtn =
  "p-1.5 rounded-md hover:bg-gray-100 text-gray-500 disabled:opacity-40";

/** Số phiếu theo nguồn, bỏ nguồn bằng 0. */
function sourceText(it: ExpenseGroupItem) {
  const parts = [
    it.nInternal ? `Nội bộ ${formatNumber(it.nInternal)}` : null,
    it.nLark ? `Lark ${formatNumber(it.nLark)}` : null,
    it.nStock ? `Kho ${formatNumber(it.nStock)}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "—";
}

/**
 * Cấu hình › Nhóm chi phí: mỗi khoản mục chi (phiếu chi nội bộ, đơn Lark PHIẾU CHI, hàng hủy,
 * xuất dùng nội bộ) thuộc một nhóm của báo cáo Lãi thuần. Đổi nhóm = ghi đè luật mặc định.
 */
export function ExpenseGroupsTab() {
  const { data, isLoading } = useExpenseGroups();
  const save = useSetExpenseGroup();
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("");

  const groups = useMemo(() => data?.groups ?? [], [data]);
  const labelOf = (g: string) =>
    g === UNMAPPED
      ? "Chưa phân nhóm"
      : (groups.find((x) => x.key === g)?.label ?? g);
  const groupOptions = groups.map((g) => ({ value: g.key, label: g.label }));
  const filterOptions = [
    { value: UNMAPPED, label: "Chưa phân nhóm" },
    ...groupOptions,
  ];

  const items = data?.items ?? [];
  const unmapped = items.filter((i) => i.group === UNMAPPED).length;
  const q = search.trim().toLowerCase();
  const rows = items.filter(
    (i) =>
      (!groupFilter || i.group === groupFilter) &&
      (!q || i.item.toLowerCase().includes(q)),
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className={`${inputCls} pl-8`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm khoản mục…"
          />
        </div>
        <div className="w-52">
          <FilterSearchableSelect
            options={filterOptions}
            value={groupFilter}
            onChange={setGroupFilter}
            placeholder="Tất cả nhóm"
          />
        </div>
        <div className="flex-1" />
        <span className="text-[12.5px] text-gray-500">
          {formatNumber(items.length)} khoản mục
          {unmapped > 0 && (
            <span className="ml-2 px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">
              {formatNumber(unmapped)} chưa phân nhóm
            </span>
          )}
        </span>
      </div>
      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
            <tr>
              <th className="p-2">Khoản mục</th>
              <th className="p-2 w-56">Số phiếu từ 30/05/2026</th>
              <th className="p-2 w-60">Nhóm</th>
              <th className="p-2 w-32">Trạng thái</th>
              <th className="p-2 w-12" />
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-gray-400">
                  Đang tải…
                </td>
              </tr>
            )}
            {!isLoading && !rows.length && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-gray-400">
                  Không có khoản mục nào
                </td>
              </tr>
            )}
            {rows.map((it) => (
              <tr key={it.item} className="border-t">
                <td className="p-2">{it.item}</td>
                <td className="p-2 text-gray-500 whitespace-nowrap">
                  {sourceText(it)}
                </td>
                <td className="p-2">
                  <FilterSearchableSelect
                    options={groupOptions}
                    value={it.group === UNMAPPED ? "" : it.group}
                    placeholder="Chưa phân nhóm"
                    onChange={(v) =>
                      v &&
                      v !== it.group &&
                      save.mutate({
                        item: it.item,
                        group: v as ExpenseGroupKey,
                      })
                    }
                    showClearOption={false}
                    allowDeselect={false}
                  />
                </td>
                <td className="p-2">
                  {it.group === UNMAPPED ? (
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">
                      Chưa phân nhóm
                    </span>
                  ) : it.overridden ? (
                    <span
                      className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700"
                      title={`Mặc định: ${labelOf(it.defaultGroup)}`}>
                      Đã sửa
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                      Mặc định
                    </span>
                  )}
                </td>
                <td className="p-2 text-right">
                  {it.overridden && (
                    <button
                      type="button"
                      className={iconBtn}
                      title={`Về mặc định (${labelOf(it.defaultGroup)})`}
                      disabled={save.isPending}
                      onClick={() =>
                        save.mutate({ item: it.item, group: null })
                      }>
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
