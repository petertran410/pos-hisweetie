"use client";

import { useState } from "react";
import type { SemiFinishedRecipeOption } from "@/lib/api/recipes";
import { IngredientSearch } from "@/components/recipes/IngredientSearch";
import { RecipeThumb } from "@/components/recipes/RecipeThumb";
import { useSemiFinishedRecipeOptions } from "@/lib/hooks/useRecipes";
import { recipeMoney } from "@/lib/recipes/cost";

export function RecipeReferencePicker({
  selected,
  excludeId,
  disabled,
  onChange,
}: {
  selected?: SemiFinishedRecipeOption;
  excludeId?: number;
  disabled?: boolean;
  onChange: (recipe?: SemiFinishedRecipeOption) => void;
}) {
  const [query, setQuery] = useState<string | null>(null);
  const { data: options = [], isFetching } = useSemiFinishedRecipeOptions(query || undefined, excludeId, query != null);

  return (
    <IngredientSearch
      openOnFocus
      selectedId={selected?.id}
      selectedLabel={selected ? `${selected.code} - ${selected.name}` : ""}
      disabled={disabled}
      ariaLabel="Tìm công thức bán thành phẩm"
      placeholder="Tìm mã hoặc tên công thức"
      emptyText="Không tìm thấy bán thành phẩm"
      items={options}
      loading={isFetching}
      onQueryChange={setQuery}
      onSelect={onChange}
      renderItem={(option) => (
        <div className="flex items-start gap-3">
          <span className="relative flex h-12 w-12 shrink-0 items-end justify-center overflow-hidden rounded bg-gray-100">
            <RecipeThumb name={option.name} categoryName={option.categoryName} src={option.image} sizes="48px" artClassName="h-11 w-auto" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">{option.name}</div>
            <div className="text-xs text-gray-500">{option.code}</div>
            {option.categoryName && <div className="mt-1 text-xs text-gray-600">{option.categoryName}</div>}
          </div>
          {option.costPerOutputUnit != null && (
            <div className="shrink-0 text-right font-semibold text-price">
              {recipeMoney(option.costPerOutputUnit)}
              {option.quantityUnit && <span className="text-xs font-normal text-gray-500">/{option.quantityUnit}</span>}
            </div>
          )}
        </div>
      )}
    />
  );
}
