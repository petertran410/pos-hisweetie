"use client";

import { useState } from "react";
import Image from "next/image";
import { DrinkArt } from "@/components/recipes/DrinkArt";
import { garnishOf, layersFromName, recipeDisplayName, vesselOf } from "@/lib/recipes/drink";

/** Ảnh công thức; chưa có ảnh hoặc ảnh lỗi thì vẽ ly minh họa. Khung cha cần `relative` + kích thước. */
export function RecipeThumb({
  name,
  categoryName,
  src,
  sizes,
  artClassName,
}: {
  name: string;
  categoryName?: string | null;
  src?: string | null;
  sizes?: string;
  artClassName?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const label = recipeDisplayName(name, categoryName);
  const vessel = vesselOf(categoryName, label);
  if (src && failedSrc !== src) {
    return (
      <Image
        src={src}
        alt=""
        fill
        sizes={sizes}
        unoptimized
        className="object-cover"
        // Ảnh có thể lỗi trước khi React gắn onError (trang dựng sẵn từ server)
        ref={(element) => {
          if (element?.complete && element.naturalWidth === 0) setFailedSrc(src);
        }}
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return <DrinkArt vessel={vessel} layers={layersFromName(label, vessel)} garnish={garnishOf(label)} className={artClassName} />;
}
