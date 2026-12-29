"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ExternalLink, Filter, Pencil, Plus, Search, X } from "lucide-react";
import type { Recipe, RecipeQueryParams } from "@/lib/api/recipes";
import { useRecipes } from "@/lib/hooks/useRecipes";
import { useCan } from "@/lib/hooks/useCan";
import { useColumnVisibility, type ColumnConfig } from "@/lib/hooks/useColumnVisibility";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { ColumnToggle } from "@/components/shared/ColumnToggle";
import { TablePagination } from "@/components/shared/TablePagination";
import { RecipeDetail, RecipeDetailRow } from "@/components/recipes/RecipeDetailRow";
import { RecipeThumb } from "@/components/recipes/RecipeThumb";
import {
  RECIPE_STATUS_COLOR,
  RECIPE_STATUS_LABEL,
  RECIPE_TYPE_LABEL,
  publicRecipePath,
  recipeMoney,
  recipeYield,
} from "@/lib/recipes/cost";

interface Props {
  query: RecipeQueryParams & { page: number; limit: number };
  onSearch: (value: string) => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  onOpenFilters: () => void;
  activeFilterCount: number;
}

const Thumb = ({ recipe }: { recipe: Recipe }) => (
  <span className="relative flex h-11 w-11 shrink-0 items-end justify-center overflow-hidden rounded-lg bg-gray-100">
    <RecipeThumb name={recipe.name} categoryName={recipe.category?.name} src={recipe.thumbnail?.fileUrl} sizes="44px" artClassName="h-10 w-auto" />
  </span>
);

const StatusBadge = ({ recipe }: { recipe: Recipe }) => (
  <span className={`whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-medium ${RECIPE_STATUS_COLOR[recipe.status]}`}>
    {RECIPE_STATUS_LABEL[recipe.status]}
  </span>
);

const COLUMNS: ColumnConfig<Recipe>[] = [
  {
    key: "name",
    label: "Tên công thức",
    visible: true,
    render: (recipe) => (
      <span className="flex min-w-56 items-center gap-3">
        <Thumb recipe={recipe} />
        <span className="font-medium text-gray-900">{recipe.name}</span>
      </span>
    ),
  },
  { key: "code", label: "Mã", visible: false, render: (recipe) => recipe.code },
  { key: "category", label: "Nhóm", visible: true, render: (recipe) => recipe.category?.name || "—" },
  { key: "type", label: "Loại", visible: true, render: (recipe) => RECIPE_TYPE_LABEL[recipe.type] },
  { key: "yield", label: "Định lượng", visible: true, render: (recipe) => recipeYield(recipe) },
  {
    key: "cost",
    label: "Giá vốn",
    visible: true,
    render: (recipe) => <span className="font-medium tabular-nums text-gray-900">{recipeMoney(recipe.liveTotalCost)}</span>,
  },
  { key: "status", label: "Trạng thái", visible: true, render: (recipe) => <StatusBadge recipe={recipe} /> },
  {
    key: "updatedAt",
    label: "Cập nhật",
    visible: false,
    render: (recipe) => new Date(recipe.updatedAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }),
  },
];

const alignOf = (key: string) => (key === "cost" ? "text-right" : "text-left");

export function RecipesTable({ query, onSearch, onPageChange, onLimitChange, onOpenFilters, activeFilterCount }: Props) {
  const { data, isLoading, isError, refetch } = useRecipes(query);
  const canViewCost = useCan("recipes", "view_cost");
  const canUpdate = useCan("recipes", "update");
  const { columns, visibleColumns, toggleColumn } = useColumnVisibility("recipeTableColumns", COLUMNS);
  const allowed = (column: { key: string }) => canViewCost || column.key !== "cost";
  const shown = visibleColumns.filter(allowed);
  const [input, setInput] = useState(query.search || "");
  // Đổi trang / bộ lọc thì dòng đang mở tự thu lại
  const [expanded, setExpanded] = useState<{ id: number; key: string } | null>(null);
  const queryKey = JSON.stringify(query);
  const expandedId = expanded?.key === queryKey ? expanded.id : null;
  const toggle = (id: number) => setExpanded(expandedId === id ? null : { id, key: queryKey });

  const applied = useRef(query.search || "");
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = input.trim();
      if (next === applied.current) return;
      applied.current = next;
      onSearch(next);
    }, 300);
    return () => clearTimeout(timer);
  }, [input, onSearch]);

  const rows = data?.data ?? [];
  const total = data?.total ?? 0;
  const colSpan = shown.length + 1;

  const message = isLoading ? (
    <div className="flex items-center justify-center gap-2 text-gray-500">
      <span className="animate-spin rounded-full h-6 w-6 border-2 border-brand border-t-transparent" />
      Đang tải...
    </div>
  ) : isError ? (
    <div className="text-gray-500">
      <AlertCircle className="mx-auto mb-2 h-8 w-8 text-red-600" />
      <p>Không thể tải danh sách công thức</p>
      <button type="button" onClick={() => refetch()} className="mt-3 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium">
        Thử lại
      </button>
    </div>
  ) : rows.length === 0 ? (
    <p className="text-gray-400">Không có công thức nào</p>
  ) : null;

  return (
    <div className="flex-1 min-w-0 flex flex-col overflow-hidden border bg-white md:m-4 md:ml-0 md:rounded-xl md:shadow-xl">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2.5">
        <h1 className="text-base font-semibold text-gray-900 whitespace-nowrap">Công thức pha chế</h1>
        <div className="order-last flex w-full gap-2 md:order-none md:w-72">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && setInput("")}
              aria-label="Tìm công thức"
              placeholder="Tìm theo mã, tên công thức"
              className="w-full border rounded-lg py-1.5 pl-8 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
            />
            {input && (
              <button type="button" onClick={() => setInput("")} aria-label="Xóa tìm kiếm" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-700">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button type="button" onClick={onOpenFilters} className="md:hidden px-3 py-1.5 border rounded-lg text-sm font-medium flex items-center gap-1.5 text-gray-600">
            <Filter className="h-4 w-4" />
            Lọc
            {activeFilterCount > 0 && <span className="rounded-full bg-brand px-1.5 text-xs text-white">{activeFilterCount}</span>}
          </button>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <a
            href="/cong-thuc"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium sm:flex items-center gap-1.5 text-gray-600">
            <ExternalLink className="h-4 w-4" /> Trang khách xem
          </a>
          <PermissionGate resource="recipes" action="create">
            <Link href="/san-pham/pha-che/new" className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium flex items-center gap-1.5">
              <Plus className="h-4 w-4" /> Tạo công thức
            </Link>
          </PermissionGate>
          <div className="hidden md:block">
            <ColumnToggle columns={columns.filter(allowed)} onToggle={toggleColumn} />
          </div>
        </div>
      </div>

      {/* Máy tính: bảng */}
      <div className="hidden flex-1 overflow-auto md:block">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 sticky top-0 z-10">
            <tr>
              {shown.map((column) => (
                <th key={column.key} className={`px-4 py-2.5 font-medium text-gray-500 whitespace-nowrap text-xs uppercase tracking-wide ${alignOf(column.key)}`}>
                  {column.label}
                </th>
              ))}
              <th className="w-24">
                <span className="sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {message ? (
              <tr>
                <td colSpan={colSpan} className="py-20 text-center">
                  {message}
                </td>
              </tr>
            ) : (
              rows.map((recipe) => {
                const open = expandedId === recipe.id;
                const publicPath = publicRecipePath(recipe);
                return (
                  <Fragment key={recipe.id}>
                    <tr
                      tabIndex={0}
                      aria-expanded={open}
                      onClick={() => toggle(recipe.id)}
                      onKeyDown={(event) => {
                        if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                        event.preventDefault();
                        toggle(recipe.id);
                      }}
                      className={`cursor-pointer border-b focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${open ? "bg-brand-soft" : "hover:bg-gray-50"}`}>
                      {shown.map((column) => (
                        <td key={column.key} className={`px-4 py-2 text-gray-700 ${column.key === "name" ? "" : "whitespace-nowrap"} ${alignOf(column.key)}`}>
                          {column.render(recipe)}
                        </td>
                      ))}
                      <td className="px-3 py-2" onClick={(event) => event.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          {publicPath && (
                            <a href={publicPath} target="_blank" rel="noopener noreferrer" aria-label={`Xem ${recipe.name} như khách hàng`} title="Xem như khách hàng" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-brand">
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                          {canUpdate && (
                            <Link href={`/san-pham/pha-che/${recipe.id}`} aria-label={`Sửa ${recipe.name}`} title="Sửa công thức" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-brand">
                              <Pencil className="h-4 w-4" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                    {open && <RecipeDetailRow recipeId={recipe.id} colSpan={colSpan} onDeleted={() => setExpanded(null)} />}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Điện thoại: danh sách, bấm để mở chi tiết ngay bên dưới */}
      <div className="min-h-0 flex-1 overflow-y-auto md:hidden">
        {message ? (
          <div className="py-20 text-center text-sm">{message}</div>
        ) : (
          rows.map((recipe) => {
            const open = expandedId === recipe.id;
            return (
              <div key={recipe.id} className="border-b">
                <button type="button" aria-expanded={open} onClick={() => toggle(recipe.id)} className={`flex w-full items-center gap-3 px-4 py-3 text-left ${open ? "bg-brand-soft" : ""}`}>
                  <Thumb recipe={recipe} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-gray-900">{recipe.name}</span>
                    <span className="mt-0.5 block text-sm text-gray-500">{recipe.category?.name || RECIPE_TYPE_LABEL[recipe.type]}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {canViewCost && <span className="text-sm font-medium tabular-nums text-gray-900">{recipeMoney(recipe.liveTotalCost)}</span>}
                    <StatusBadge recipe={recipe} />
                  </span>
                </button>
                {open && <RecipeDetail recipeId={recipe.id} onDeleted={() => setExpanded(null)} />}
              </div>
            );
          })
        )}
      </div>

      <TablePagination
        page={query.page}
        total={total}
        limit={query.limit}
        unit="công thức"
        onPageChange={onPageChange}
        onLimitChange={onLimitChange}
      />
    </div>
  );
}
