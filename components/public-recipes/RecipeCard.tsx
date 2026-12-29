import Link from "next/link";
import { Play } from "lucide-react";
import { RecipeThumb } from "@/components/recipes/RecipeThumb";
import { layersFromName, recipeDisplayName, vesselOf } from "@/lib/recipes/drink";
import { formatYield, money } from "@/lib/public-recipes/format";
import type { PublicRecipeCard } from "@/lib/public-recipes/types";
import styles from "./recipes.module.css";

/** Thẻ công thức cho khách: ảnh thật nếu có, không thì ly minh họa theo màu nguyên liệu trong tên. */
export function RecipeCard({ recipe, showCost = false }: { recipe: PublicRecipeCard; showCost?: boolean }) {
  const name = recipeDisplayName(recipe.name, recipe.category?.name);
  const tint = layersFromName(name, vesselOf(recipe.category?.name, name))[0].color;
  return (
    <Link href={`/cong-thuc/${recipe.slug}`} className={styles.card}>
      <span className={styles.cardArt} style={{ "--tint": tint } as React.CSSProperties}>
        <RecipeThumb name={recipe.name} categoryName={recipe.category?.name} src={recipe.thumbnail} sizes="(max-width: 720px) 50vw, 25vw" />
        {recipe.mediaCounts.videos > 0 && (
          <span className={styles.videoTag}>
            <Play aria-hidden="true" /> Có video
          </span>
        )}
      </span>
      <span className={styles.cardName}>{name}</span>
      <span className={styles.cardMeta}>
        {showCost && recipe.totalCost ? `Nguyên liệu khoảng ${money(recipe.totalCost)}` : formatYield(recipe.yield)}
      </span>
    </Link>
  );
}
