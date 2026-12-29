"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Archive, ExternalLink, EyeOff, Globe, Link2, Loader2, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Recipe, RecipeIngredientPayload } from "@/lib/api/recipes";
import { useCan } from "@/lib/hooks/useCan";
import { useRecipe } from "@/lib/hooks/useRecipes";
import { useRecipeActions } from "@/lib/hooks/useRecipeActions";
import { RecipeComments } from "@/components/recipes/RecipeComments";
import { RecipeThumb } from "@/components/recipes/RecipeThumb";
import {
  RECIPE_STATUS_COLOR,
  RECIPE_STATUS_LABEL,
  RECIPE_TYPE_LABEL,
  ingredientLineCost,
  publicRecipePath,
  recipeMoney,
  recipeYield,
  totalIngredientCost,
} from "@/lib/recipes/cost";
import { formatNumber } from "@/lib/utils";

type Tab = "recipe" | "info" | "comment";

const TABS: { key: Tab; label: string }[] = [
  { key: "recipe", label: "Công thức" },
  { key: "info", label: "Thông tin" },
  { key: "comment", label: "Bình luận" },
];

const secondaryButton =
  "px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 text-gray-600 disabled:opacity-50";

const ingredientName = (row: RecipeIngredientPayload) =>
  row.sourceType === "PRODUCT"
    ? { name: row.product?.name || "Sản phẩm", code: row.product?.code }
    : row.sourceType === "SEMI_FINISHED"
      ? { name: row.recipeReference?.name || "Bán thành phẩm", code: row.recipeReference?.code }
      : { name: row.customName || "Nguyên liệu ngoài", code: undefined };

/** Dòng chi tiết trong bảng: đứng yên khi bảng cuộn ngang, rộng bằng vùng nhìn thấy. */
export function RecipeDetailRow({ recipeId, colSpan, onDeleted }: { recipeId: number; colSpan: number; onDeleted?: () => void }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = wrapperRef.current;
    let box = element?.parentElement ?? null;
    while (box && !["auto", "scroll"].includes(getComputedStyle(box).overflowX)) box = box.parentElement;
    if (!element || !box) return;
    const scroller = box;
    const update = () => {
      element.style.width = `${scroller.clientWidth}px`;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  return (
    <tr>
      <td colSpan={colSpan} className="p-0">
        <div ref={wrapperRef} className="sticky left-0" style={{ width: 0 }}>
          <div className="m-2 rounded-lg border-2 border-brand bg-white">
            <RecipeDetail recipeId={recipeId} onDeleted={onDeleted} />
          </div>
        </div>
      </td>
    </tr>
  );
}

/** Nội dung chi tiết, dùng chung cho bảng (máy tính) và danh sách (điện thoại). */
export function RecipeDetail({ recipeId, onDeleted }: { recipeId: number; onDeleted?: () => void }) {
  const { data: recipe, isLoading, isError, refetch } = useRecipe(recipeId);
  const [tab, setTab] = useState<Tab>("recipe");
  const canUpdate = useCan("recipes", "update");
  const canPublish = useCan("recipes", "publish");
  const canDelete = useCan("recipes", "delete");
  const canArchive = useCan("recipes", "archive");
  const { run, busy } = useRecipeActions();

  if (isLoading)
    return (
      <p className="flex items-center justify-center gap-2 py-10 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin text-brand" /> Đang tải công thức...
      </p>
    );
  if (isError || !recipe)
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-sm text-gray-500">
        Không thể tải công thức.
        <button type="button" onClick={() => refetch()} className={secondaryButton}>
          Thử lại
        </button>
      </div>
    );

  const isDraft = recipe.status === "DRAFT";
  const isArchived = recipe.status === "ARCHIVED";
  const publicPath = publicRecipePath(recipe);
  const cover = recipe.images?.find((media) => media.mediaType === "IMAGE")?.fileUrl;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${publicPath}`);
      toast.success("Đã sao chép link cho khách");
    } catch {
      toast.error("Không thể sao chép link");
    }
  };

  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 pt-4">
        <span className="relative flex h-16 w-16 shrink-0 items-end justify-center overflow-hidden rounded-lg bg-gray-100">
          <RecipeThumb name={recipe.name} categoryName={recipe.category?.name} src={cover} sizes="64px" artClassName="h-[60px] w-auto" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="text-lg font-semibold text-gray-900">{recipe.name}</h3>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${RECIPE_STATUS_COLOR[recipe.status]}`}>{RECIPE_STATUS_LABEL[recipe.status]}</span>
          </div>
          <p className="mt-0.5 text-gray-500">
            {recipe.code}, {recipeYield(recipe)}
          </p>
        </div>
        {publicPath && (
          <div className="flex gap-2">
            <button type="button" onClick={copyLink} className={secondaryButton}>
              <Link2 className="h-4 w-4" /> Sao chép link
            </button>
            <a href={publicPath} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
              <ExternalLink className="h-4 w-4" /> Xem như khách
            </a>
          </div>
        )}
      </div>

      <div className="mt-2 flex border-b px-4" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 font-medium border-b-2 ${tab === item.key ? "border-brand text-brand" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
            {item.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {tab === "recipe" && <RecipeTab recipe={recipe} />}
        {tab === "info" && <InfoTab recipe={recipe} />}
        {tab === "comment" && <RecipeComments recipeId={recipe.id} compact />}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
        <div className="flex gap-2">
          {isDraft && canDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (await run("delete", recipe)) onDeleted?.();
              }}
              className="px-3 py-1.5 border rounded-lg hover:bg-red-50 text-sm font-medium flex items-center gap-1.5 text-red-600 disabled:opacity-50">
              <Trash2 className="h-4 w-4" /> Xóa
            </button>
          )}
          {recipe.status === "PUBLISHED" && canArchive && (
            <button type="button" disabled={busy} onClick={() => run("archive", recipe)} className={secondaryButton}>
              <Archive className="h-4 w-4" /> Lưu trữ
            </button>
          )}
          {isArchived && canArchive && (
            <button type="button" disabled={busy} onClick={() => run("restore", recipe)} className={secondaryButton}>
              <RotateCcw className="h-4 w-4" /> Khôi phục
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {recipe.status === "PUBLISHED" && canPublish && (
            <button type="button" disabled={busy} onClick={() => run("unpublish", recipe)} className={secondaryButton}>
              <EyeOff className="h-4 w-4" /> Ngừng công khai
            </button>
          )}
          {isDraft && canPublish && (
            <button type="button" disabled={busy} onClick={() => run("publish", recipe)} className={secondaryButton}>
              <Globe className="h-4 w-4" /> Công khai cho khách
            </button>
          )}
          <Link href={`/san-pham/pha-che/${recipe.id}`} className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium flex items-center gap-1.5">
            {canUpdate ? <Pencil className="h-4 w-4" /> : <ExternalLink className="h-4 w-4" />}
            {canUpdate ? "Sửa công thức" : "Mở công thức"}
          </Link>
        </div>
      </div>
    </div>
  );
}

function RecipeTab({ recipe }: { recipe: Recipe }) {
  const canViewCost = useCan("recipes", "view_cost");
  const ingredients = recipe.ingredients || [];
  const steps = recipe.steps || [];
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section>
        <h4 className="mb-2 font-semibold text-gray-900">Nguyên liệu</h4>
        {ingredients.length === 0 ? (
          <p className="text-gray-400">Chưa có nguyên liệu.</p>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Tên</th>
                <th className="px-3 py-2 text-right font-medium">Định lượng</th>
                {canViewCost && <th className="px-3 py-2 text-right font-medium">Giá vốn</th>}
              </tr>
            </thead>
            <tbody>
              {ingredients.map((row, index) => {
                const label = ingredientName(row);
                return (
                  <tr key={row.id || index} className="border-b">
                    <td className="px-3 py-2">
                      <span className="text-gray-900">{label.name}</span>
                      {(label.code || row.note) && <span className="block text-xs text-gray-500">{[label.code, row.note].filter(Boolean).join(", ")}</span>}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                      <b className="font-semibold text-gray-900">{formatNumber(row.quantity)}</b> {row.unit || row.customUnit || ""}
                    </td>
                    {canViewCost && <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums text-gray-700">{recipeMoney(ingredientLineCost(row))}</td>}
                  </tr>
                );
              })}
            </tbody>
            {canViewCost && (
              <tfoot>
                <tr className="font-semibold text-gray-900">
                  <td className="px-3 py-2" colSpan={2}>
                    Tổng giá vốn
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{recipeMoney(totalIngredientCost(ingredients))}</td>
                </tr>
              </tfoot>
            )}
          </table>
        )}
      </section>
      <section>
        <h4 className="mb-2 font-semibold text-gray-900">Quy trình</h4>
        {steps.length === 0 ? (
          <p className="text-gray-400">Chưa có quy trình.</p>
        ) : (
          <ol className="space-y-3">
            {steps.map((step, index) => (
              <li key={step.id || index} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand">{index + 1}</span>
                <div className="min-w-0 pt-1">
                  {step.title && !/^bước\s*\d+$/i.test(step.title.trim()) && <p className="font-medium text-gray-900">{step.title}</p>}
                  <p className="whitespace-pre-wrap text-gray-700">{step.content}</p>
                  {step.notes && <p className="mt-1 text-xs text-gray-500">{step.notes}</p>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function InfoTab({ recipe }: { recipe: Recipe }) {
  const facts = [
    ["Loại", RECIPE_TYPE_LABEL[recipe.type]],
    ["Nhóm", recipe.category?.name],
    ["Định lượng", recipeYield(recipe)],
    ["Bảo quản", recipe.storage],
    ["Sản phẩm đầu ra", recipe.outputProduct ? `${recipe.outputProduct.code} - ${recipe.outputProduct.name}` : null],
    ["Cập nhật", new Date(recipe.updatedAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })],
  ];
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-gray-500">{label}</dt>
            <dd className="mt-0.5 text-gray-900">{value || "—"}</dd>
          </div>
        ))}
      </dl>
      <div>
        <h4 className="text-xs text-gray-500">Mô tả</h4>
        <p className="mt-0.5 whitespace-pre-wrap text-gray-900">{recipe.description || "—"}</p>
      </div>
      {recipe.images?.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {recipe.images.map((media, index) =>
            media.mediaType === "VIDEO" ? (
              <video key={media.id || index} src={media.fileUrl} controls preload="metadata" className="h-36 rounded-lg border bg-black" />
            ) : (
              <a key={media.id || index} href={media.fileUrl} target="_blank" rel="noopener noreferrer" className="relative block h-36 w-36 overflow-hidden rounded-lg border bg-gray-50">
                <RecipeThumb name={recipe.name} categoryName={recipe.category?.name} src={media.fileUrl} sizes="144px" artClassName="h-full w-full" />
              </a>
            ),
          )}
        </div>
      )}
    </div>
  );
}
