"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { DrinkArt } from "@/components/recipes/DrinkArt";
import { RecipeCard } from "@/components/public-recipes/RecipeCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { garnishOf, layersFromName, recipeDisplayName, vesselOf } from "@/lib/recipes/drink";
import type { RecipeListResponse } from "@/lib/public-recipes/types";
import styles from "@/components/public-recipes/recipes.module.css";

export type CatalogueQuery = {
  search: string;
  type: string;
  categoryId: string;
  sort: "newest" | "name" | "cost";
  page: number;
};

const SORTS: Array<{ value: CatalogueQuery["sort"]; label: string }> = [
  { value: "newest", label: "Mới nhất" },
  { value: "name", label: "Tên A–Z" },
  { value: "cost", label: "Giá nguyên liệu thấp" },
];

const TYPE_LABEL: Record<string, string> = { FINISHED_PRODUCT: "Món hoàn chỉnh", SEMI_FINISHED: "Phần chuẩn bị sẵn" };

export default function CatalogueClient({ result, query }: { result: RecipeListResponse; query: CatalogueQuery }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(query.search);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLElement>(null);

  const go = (next: Partial<CatalogueQuery>) => {
    const values = { ...query, page: 1, ...next };
    const params = new URLSearchParams();
    if (values.search) params.set("search", values.search);
    if (values.type) params.set("type", values.type);
    if (values.categoryId) params.set("categoryId", values.categoryId);
    if (values.sort !== "newest") params.set("sort", values.sort);
    if (values.page > 1) params.set("page", String(values.page));
    startTransition(() => router.push(`/cong-thuc${params.size ? `?${params}` : ""}`, { scroll: false }));
  };

  // Phím "/" nhảy vào ô tìm
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || target.closest("input, textarea")) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const filtered = !!(query.search || query.categoryId || query.type);
  const clear = () => {
    setSearch("");
    go({ search: "", type: "", categoryId: "" });
  };

  // Món uống trước, phần chuẩn bị sẵn (trà ủ, thạch, foam) sau
  const categories = [...result.categories].sort(
    (a, b) => Number(a.type === "SEMI_FINISHED") - Number(b.type === "SEMI_FINISHED"),
  );
  const activeCategory = categories.find((category) => String(category.id) === query.categoryId);

  // 4 ly khác màu xếp trên quầy ở đầu trang
  const shelf: Array<{ slug: string; name: string; layers: ReturnType<typeof layersFromName> }> = [];
  for (const recipe of result.data) {
    const name = recipeDisplayName(recipe.name, recipe.category?.name);
    if (vesselOf(recipe.category?.name, name) !== "glass") continue;
    const layers = layersFromName(name, "glass");
    if (shelf.some((item) => item.layers[0].color === layers[0].color)) continue;
    shelf.push({ slug: recipe.slug, name, layers });
    if (shelf.length === 4) break;
  }
  const showShelf = !filtered && query.page === 1 && shelf.length >= 3;

  return (
    <main>
      <section className={styles.hero}>
        <div className={`public-wrap ${styles.heroInner} ${showShelf ? "" : styles.heroCompact}`}>
          <div className={styles.heroCopy}>
            <h1>Công thức pha chế cho quán của bạn</h1>
            {showShelf && <p>Định lượng rõ ràng, làm theo từng bước, tải về in dán quầy được ngay.</p>}
            <form
              role="search"
              className={styles.search}
              onSubmit={(event) => {
                event.preventDefault();
                go({ search: search.trim() });
              }}>
              <Search aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                enterKeyHint="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Tìm công thức"
                placeholder="Tên món, nguyên liệu"
              />
              {search && (
                <button
                  type="button"
                  className={styles.searchClear}
                  aria-label="Xóa chữ đang tìm"
                  onClick={() => {
                    setSearch("");
                    if (query.search) go({ search: "" });
                    searchRef.current?.focus();
                  }}>
                  <X aria-hidden="true" />
                </button>
              )}
              <button type="submit" className={styles.searchSubmit}>
                Tìm
              </button>
            </form>
          </div>
          {showShelf && (
            <ul className={styles.shelf} aria-label="Công thức mới">
              {shelf.map((item) => (
                <li key={item.slug}>
                  <Link href={`/cong-thuc/${item.slug}`} aria-label={item.name} title={item.name}>
                    <DrinkArt vessel="glass" layers={item.layers} garnish={garnishOf(item.name)} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section ref={listRef} className={`public-wrap ${styles.list}`} aria-busy={pending}>
        <div className={styles.filters}>
          <div className={styles.chips} role="group" aria-label="Nhóm công thức">
            <button type="button" aria-pressed={!query.categoryId && !query.type} onClick={() => go({ categoryId: "", type: "" })}>
              Tất cả
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={String(category.id) === query.categoryId}
                onClick={() => go({ categoryId: String(category.id), type: "" })}>
                {category.name}
              </button>
            ))}
          </div>
          <div className={styles.sort} role="group" aria-label="Sắp xếp">
            {SORTS.map((sort) => (
              <button key={sort.value} type="button" aria-pressed={query.sort === sort.value} onClick={() => go({ sort: sort.value })}>
                {sort.label}
              </button>
            ))}
          </div>
        </div>

        <h2 className={styles.listTitle} aria-live="polite">
          {result.total} công thức
          {activeCategory ? ` ${activeCategory.name.toLowerCase()}` : TYPE_LABEL[query.type] ? `, ${TYPE_LABEL[query.type].toLowerCase()}` : ""}
          {query.search && ` cho “${query.search}”`}
        </h2>

        {result.data.length ? (
          <>
            <div className={`${styles.grid} ${pending ? styles.pending : ""}`}>
              {result.data.map((recipe) => (
                <RecipeCard key={recipe.slug} recipe={recipe} showCost={query.sort === "cost"} />
              ))}
            </div>
            <div className={styles.pager}>
              <TablePagination
                framed={false}
                hideOnSinglePage
                page={result.page}
                total={result.total}
                limit={result.limit}
                unit="công thức"
                loading={pending}
                onPageChange={(page) => {
                  go({ page });
                  listRef.current?.scrollIntoView({ block: "start" });
                }}
              />
            </div>
          </>
        ) : (
          <div className={styles.empty}>
            <h3>Chưa có công thức nào khớp</h3>
            <p>Thử tên nguyên liệu ngắn hơn, ví dụ “đào” hoặc “chanh leo”.</p>
            <button type="button" className={styles.button} onClick={clear}>
              Xem tất cả công thức
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
