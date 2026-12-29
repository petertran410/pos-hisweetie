"use client";

import { useState } from "react";
import type { RecipeQueryParams, RecipeStatus, RecipeType } from "@/lib/api/recipes";
import { FilterMultiSelect, FilterSearchableSelect } from "@/components/ui/filters";
import { ChipGroup, FilterSection, MobileFilterSheet, SearchableChecklist } from "@/components/shared/MobileFilters";
import { useRecipeCategories, useRecipeIngredientOptions } from "@/lib/hooks/useRecipes";
import { RECIPE_STATUS_LABEL, RECIPE_TYPE_LABEL } from "@/lib/recipes/cost";

export type RecipeFilters = Pick<RecipeQueryParams, "type" | "status" | "categoryId" | "ingredientFilters">;

interface Props {
  filters: RecipeFilters;
  onChange: (filters: RecipeFilters) => void;
}

const STATUS_OPTIONS = Object.entries(RECIPE_STATUS_LABEL).map(([value, label]) => ({ value, label }));
const TYPE_OPTIONS = Object.entries(RECIPE_TYPE_LABEL).map(([value, label]) => ({ value, label }));

/** Chip chọn 1, bấm lại để bỏ; cùng kiểu chip trang Lead. */
function FilterChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value?: string;
  onChange: (value?: string) => void;
}) {
  return (
    <div>
      <span className="block text-sm font-medium text-gray-700 mb-2">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const on = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? undefined : option.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                on
                  ? "bg-brand text-white border-brand shadow-sm"
                  : "border-gray-200 text-gray-700 hover:border-brand hover:bg-brand-soft"
              }`}>
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function RecipesSidebar({ filters, onChange }: Props) {
  const { data: categories = [] } = useRecipeCategories();
  const { data: ingredientOptions = [] } = useRecipeIngredientOptions();
  const active = Object.values(filters).filter(Boolean).length;

  return (
    <aside className="w-64 border m-4 rounded-xl custom-sidebar-scroll bg-white shadow-xl flex flex-col">
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <h2 className="font-semibold">Bộ lọc</h2>
        {active > 0 && (
          <button type="button" onClick={() => onChange({})} className="text-xs text-brand hover:underline">
            Xóa tất cả ({active})
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-4">
        <FilterChips
          label="Trạng thái"
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(value) => onChange({ ...filters, status: value as RecipeStatus | undefined })}
        />
        <FilterChips
          label="Loại"
          options={TYPE_OPTIONS}
          value={filters.type}
          onChange={(value) => onChange({ ...filters, type: value as RecipeType | undefined })}
        />
        <div>
          <span className="block text-sm font-medium text-gray-700 mb-2">Nhóm</span>
          <FilterSearchableSelect
            options={categories.map((category) => ({ value: String(category.id), label: category.name }))}
            value={filters.categoryId ? String(filters.categoryId) : ""}
            onChange={(value) => onChange({ ...filters, categoryId: value ? Number(value) : undefined })}
            placeholder="Tất cả nhóm"
            searchPlaceholder="Tìm nhóm..."
          />
        </div>
        <div>
          <span className="block text-sm font-medium text-gray-700 mb-2">Có nguyên liệu</span>
          <FilterMultiSelect
            options={ingredientOptions}
            values={filters.ingredientFilters || []}
            onChange={(values) => onChange({ ...filters, ingredientFilters: values.length ? values : undefined })}
            placeholder="Tất cả nguyên liệu"
            searchPlaceholder="Tìm nguyên liệu..."
            multiLabel={(count) => `Có 1 trong ${count} nguyên liệu`}
            panelWidth={440}
          />
        </div>
      </div>
    </aside>
  );
}

/** Bộ lọc trên điện thoại (bottom sheet), cùng nội dung với sidebar. */
export function RecipeMobileFilters({
  filters,
  onApply,
  onClose,
}: {
  filters: RecipeFilters;
  onApply: (filters: RecipeFilters) => void;
  onClose: () => void;
}) {
  const { data: categories = [] } = useRecipeCategories();
  const { data: ingredientOptions = [] } = useRecipeIngredientOptions();
  const [draft, setDraft] = useState(filters);
  const pick = (current: string | undefined, next: string[]) => (next[0] === current ? undefined : next[0]);

  return (
    <MobileFilterSheet
      activeCount={Object.values(draft).filter(Boolean).length}
      onReset={() => setDraft({})}
      onApply={() => onApply(draft)}
      onClose={onClose}>
      <FilterSection label="Trạng thái" defaultOpen>
        <ChipGroup
          multiple={false}
          options={STATUS_OPTIONS}
          values={draft.status ? [draft.status] : []}
          onChange={(values) => setDraft({ ...draft, status: pick(draft.status, values) as RecipeStatus | undefined })}
        />
      </FilterSection>
      <FilterSection label="Loại" defaultOpen>
        <ChipGroup
          multiple={false}
          options={TYPE_OPTIONS}
          values={draft.type ? [draft.type] : []}
          onChange={(values) => setDraft({ ...draft, type: pick(draft.type, values) as RecipeType | undefined })}
        />
      </FilterSection>
      <FilterSection label="Nhóm" defaultOpen>
        <ChipGroup
          multiple={false}
          options={categories.map((category) => ({ value: String(category.id), label: category.name }))}
          values={draft.categoryId ? [String(draft.categoryId)] : []}
          onChange={(values) => setDraft({ ...draft, categoryId: values[0] ? Number(values[0]) : undefined })}
        />
      </FilterSection>
      <FilterSection
        label="Có nguyên liệu"
        summary={draft.ingredientFilters?.length ? `${draft.ingredientFilters.length} nguyên liệu` : undefined}>
        <SearchableChecklist
          options={ingredientOptions}
          values={draft.ingredientFilters || []}
          searchPlaceholder="Tìm nguyên liệu..."
          onChange={(values) => setDraft({ ...draft, ingredientFilters: values.length ? values : undefined })}
        />
      </FilterSection>
    </MobileFilterSheet>
  );
}
