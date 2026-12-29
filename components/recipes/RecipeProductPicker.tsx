"use client";

import { useState } from "react";
import Image from "next/image";
import type { RecipeIngredientProduct } from "@/lib/api/recipes";
import { IngredientSearch } from "@/components/recipes/IngredientSearch";
import { useRecipeIngredientProducts } from "@/lib/hooks/useRecipes";
import { recipeMoney } from "@/lib/recipes/cost";
import { formatCurrency } from "@/lib/utils";

function ProductImage({ src, name }: { src?: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-gray-200 text-xs">
      {src && !failed ? <Image src={src} alt={name} fill sizes="48px" unoptimized className="object-cover" onError={() => setFailed(true)} /> : "📦"}
    </div>
  );
}

export function RecipeProductPicker({
  value,
  selectedProduct,
  disabled,
  showCost,
  onChange,
}: {
  value?: number;
  selectedProduct?: RecipeIngredientProduct;
  disabled?: boolean;
  showCost: boolean;
  onChange: (product?: RecipeIngredientProduct) => void;
}) {
  const [query, setQuery] = useState<string | null>(null);
  const { data: products = [], isFetching } = useRecipeIngredientProducts(query || undefined, !!query);

  return (
    <IngredientSearch
      selectedId={value}
      selectedLabel={selectedProduct ? `${selectedProduct.code} - ${selectedProduct.name}` : value ? `Sản phẩm #${value}` : ""}
      disabled={disabled}
      ariaLabel="Tìm sản phẩm theo mã hoặc tên"
      placeholder="Tìm mã hoặc tên sản phẩm"
      emptyText="Không tìm thấy sản phẩm"
      items={products}
      loading={isFetching}
      onQueryChange={setQuery}
      onSelect={onChange}
      renderItem={(product) => (
        <div className="flex items-start gap-3">
          <ProductImage src={product.image} name={product.name} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">{product.name}</div>
            <div className="text-xs text-gray-500">{product.code}</div>
          </div>
          {showCost && (
            <div className="shrink-0 text-right">
              <div className="font-semibold text-price">{product.retailPrice == null ? "—" : formatCurrency(product.retailPrice)}</div>
              <div className="text-xs text-gray-500">{product.unitCost == null ? "Chưa có giá/gram" : `${recipeMoney(product.unitCost)}/gram`}</div>
            </div>
          )}
        </div>
      )}
    />
  );
}
