import type { Metadata } from "next";
import { getPublicRecipes } from "@/lib/public-recipes/fetcher";
import CatalogueClient from "./CatalogueClient";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function value(params: Record<string, string | string[] | undefined>, key: string) {
  const item = params[key];
  return Array.isArray(item) ? item[0] : item || "";
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const query = value(params, "search");
  return { title: { absolute: query ? `Công thức “${query}” | LerMao & Trà Phượng Hoàng` : "Công thức pha chế | LerMao & Trà Phượng Hoàng" }, description: "Công thức trà trái cây, trà đá xay, trà ủ lạnh, thạch và kem foam cho quán: định lượng, các bước làm, tải PDF.", alternates: { canonical: "/cong-thuc" } };
}

export default async function RecipesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const page = Math.max(1, Number(value(params, "page")) || 1);
  const sort = (["newest", "name", "cost"] as const).includes(value(params, "sort") as "newest" | "name" | "cost") ? value(params, "sort") as "newest" | "name" | "cost" : "newest";
  const result = await getPublicRecipes({ search: value(params, "search"), type: value(params, "type"), categoryId: value(params, "categoryId"), sort, page, limit: 12 });
  return <CatalogueClient result={result} query={{ search: value(params, "search"), type: value(params, "type"), categoryId: value(params, "categoryId"), sort, page }} />;
}
