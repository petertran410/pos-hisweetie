"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Menu from "@radix-ui/react-dropdown-menu";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useRef } from "react";
import { ChevronLeft, ChevronRight, Download, Minus, Plus, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { DrinkArt } from "@/components/recipes/DrinkArt";
import { RecipeCard } from "@/components/public-recipes/RecipeCard";
import {
  garnishOf,
  ingredientDisplayName,
  layersFromIngredients,
  layersFromName,
  recipeDisplayName,
  vesselOf,
} from "@/lib/recipes/drink";
import { formatYield, money, quantity } from "@/lib/public-recipes/format";
import type { PublicRecipe } from "@/lib/public-recipes/types";
import { PhotoTrack } from "@/components/public-recipes/PhotoTrack";
import styles from "@/components/public-recipes/recipes.module.css";

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";
const MAX_SERVINGS = 99;

function storageRows(storage: unknown): string[] {
  if (!storage) return [];
  if (typeof storage === "string") return [storage];
  if (typeof storage !== "object" || Array.isArray(storage)) return [];
  return Object.values(storage as Record<string, unknown>)
    .filter((value) => ["string", "number"].includes(typeof value))
    .map(String);
}

export default function DetailClient({ recipe }: { recipe: PublicRecipe }) {
  const name = recipeDisplayName(recipe.name, recipe.category?.name);
  const media = [...recipe.media].sort((a, b) => a.sortOrder - b.sortOrder);
  const videos = media.filter((item) => item.type === "VIDEO");
  const photos = media.filter((item) => item.type === "IMAGE");
  // Ảnh lỗi thì bỏ ra khỏi bộ ảnh; hết ảnh thì hiện hình minh họa
  const [failed, setFailed] = useState<string[]>([]);
  const images = photos.filter((photo) => !failed.includes(photo.url));
  const markFailed = (url: string) => {
    setFailed((current) => (current.includes(url) ? current : [...current, url]));
    setImageIndex(0);
  };
  const steps = [...recipe.steps].sort((a, b) => a.sortOrder - b.sortOrder);
  const storage = storageRows(recipe.storage);

  const [imageIndex, setImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [servings, setServings] = useState(1);
  const [active, setActive] = useState<number | null>(null);

  const vessel = vesselOf(recipe.category?.name, name);
  const layers = useMemo(() => {
    // Mẻ thạch / foam / trà ủ có một màu chung; chỉ ly nước mới chia lớp theo định lượng
    const real = vessel === "glass" ? layersFromIngredients(recipe.ingredients) : [];
    return real.length ? real : layersFromName(name, vessel);
  }, [vessel, recipe.ingredients, name]);
  const colorOf = (index: number) => (images.length ? undefined : layers.find((layer) => layer.source === index)?.color);
  // Chấm màu nối nguyên liệu với lớp trong hình minh họa; món không vẽ theo lớp thì bỏ
  const showSwatches = !images.length && recipe.ingredients.some((_, index) => colorOf(index));

  const servingUnit = recipe.yield.unit || "phần";
  const total = recipe.totalCost ? recipe.totalCost * servings : null;

  const move = (step: number) => setImageIndex((index) => (index + step + images.length) % images.length);
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") setImageIndex((index) => (index - 1 + images.length) % images.length);
      if (event.key === "ArrowRight") setImageIndex((index) => (index + 1) % images.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxOpen, images.length]);

  // Nhiều ảnh: hàng ảnh nhỏ tự cuộn để ảnh đang xem luôn nằm trong tầm nhìn
  const thumbsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = thumbsRef.current;
    const thumb = row?.children[imageIndex] as HTMLElement | undefined;
    if (row && thumb) row.scrollTo({ left: thumb.offsetLeft - (row.clientWidth - thumb.clientWidth) / 2, behavior: "smooth" });
  }, [imageIndex]);

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: name, url: location.href });
      else {
        await navigator.clipboard.writeText(location.href);
        toast.success("Đã sao chép đường dẫn");
      }
    } catch (error) {
      if ((error as DOMException).name !== "AbortError") toast.error("Chưa chia sẻ được. Hãy sao chép đường dẫn trên trình duyệt.");
    }
  };

  const saveFile = async (url: string, filename: string) => {
    const id = toast.loading("Đang tải về...");
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error();
      saveBlob(await response.blob(), filename);
      toast.success("Đã tải về", { id });
    } catch {
      toast.error("Chưa tải được. Thử lại sau ít phút.", { id });
    }
  };
  const savePdf = (variant: "full" | "guide") =>
    saveFile(`${API_URL}/public/recipes/${encodeURIComponent(recipe.slug)}/pdf?variant=${variant}`, `${recipe.slug}-${variant}.pdf`);

  const actions = (
    <>
      <Menu.Root>
        <Menu.Trigger className={`${styles.button} ${styles.primary}`}>
          <Download aria-hidden="true" /> Tải về
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className={styles.menu} sideOffset={8} align="start" collisionPadding={12}>
            <Menu.Item onSelect={() => savePdf("guide")}>PDF định lượng và cách làm</Menu.Item>
            <Menu.Item onSelect={() => savePdf("full")}>PDF kèm giá nguyên liệu</Menu.Item>
            {images.length > 0 && (
              <Menu.Item onSelect={() => saveFile(images[imageIndex].url, `${recipe.slug}-${imageIndex + 1}`)}>Ảnh đang xem</Menu.Item>
            )}
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
      <button type="button" className={styles.button} onClick={share}>
        <Share2 aria-hidden="true" /> Chia sẻ
      </button>
    </>
  );

  return (
    <main className={`public-wrap ${styles.detail}`}>
      <nav className={styles.breadcrumb} aria-label="Vị trí trang">
        <Link href="/cong-thuc">
          <ChevronLeft aria-hidden="true" /> Công thức
        </Link>
        {recipe.category && <Link href={`/cong-thuc?categoryId=${recipe.category.id}`}>{recipe.category.name}</Link>}
      </nav>

      <div className={styles.detailGrid}>
        <div className={styles.visual}>
          {images.length ? (
            <>
              <div className={styles.photo}>
                <PhotoTrack index={imageIndex} onIndexChange={setImageIndex} animated={!lightboxOpen}>
                  {images.map((image, index) => (
                    <button key={image.url} type="button" className={styles.slide} onClick={() => { setImageIndex(index); setLightboxOpen(true); }} tabIndex={index === imageIndex ? 0 : -1} aria-label={`Phóng to ảnh ${index + 1}`}>
                      <Image src={image.url} alt={image.altText || name} fill sizes="(max-width: 900px) 100vw, 40vw" unoptimized priority={index === 0}
                        ref={(element) => {
                          if (element?.complete && element.currentSrc && element.naturalWidth === 0) markFailed(image.url);
                        }}
                        onError={() => markFailed(image.url)}
                      />
                    </button>
                  ))}
                </PhotoTrack>
                {images.length > 1 && <span className={styles.counter} aria-live="polite">{imageIndex + 1}/{images.length}</span>}
              </div>
              {images.length > 1 && (
                <div className={styles.thumbs} ref={thumbsRef}>
                  {images.map((image, index) => (
                    <button key={image.url} type="button" aria-label={`Xem ảnh ${index + 1}`} aria-current={index === imageIndex} onClick={() => setImageIndex(index)}>
                      <Image src={image.url} alt="" width={120} height={120} unoptimized onError={() => markFailed(image.url)} />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className={styles.artStage} style={{ "--tint": layers[0].color } as React.CSSProperties}>
              <DrinkArt vessel={vessel} layers={layers} garnish={garnishOf(name)} active={layers.some((layer) => layer.source === active) ? active : null} />
              <p>Hình minh họa</p>
            </div>
          )}
          {videos.map((video) => (
            <video key={video.url} className={styles.video} controls preload="metadata" playsInline aria-label={video.altText || `Video cách làm ${name}`}>
              <source src={video.url} />
            </video>
          ))}
        </div>

        <div>
          <h1 className={styles.title}>{name}</h1>
          {recipe.description && <p className={styles.lead}>{recipe.description}</p>}
          <p className={styles.yield}>{formatYield(recipe.yield)}</p>
          <div className={styles.actions}>{actions}</div>

          <section className={styles.block}>
            <div className={styles.blockHead}>
              <h2>Nguyên liệu</h2>
              <div className={styles.stepper} role="group" aria-label={`Số ${servingUnit} cần làm`}>
                <button type="button" aria-label={`Bớt một ${servingUnit}`} disabled={servings <= 1} onClick={() => setServings((value) => value - 1)}>
                  <Minus aria-hidden="true" />
                </button>
                <output>
                  {servings} {servingUnit}
                </output>
                <button type="button" aria-label={`Thêm một ${servingUnit}`} disabled={servings >= MAX_SERVINGS} onClick={() => setServings((value) => value + 1)}>
                  <Plus aria-hidden="true" />
                </button>
              </div>
            </div>
            <ul className={styles.ingredients}>
              {recipe.ingredients.map((item, index) => {
                const label = ingredientDisplayName(item.name);
                const color = colorOf(index);
                return (
                  <li key={`${item.name}-${index}`} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)}>
                    {showSwatches && <span className={styles.swatch} style={color ? { background: color } : undefined} aria-hidden="true" />}
                    <span className={styles.ingredientName}>
                      {label.name}
                      {(label.pack || item.note) && <small>{[label.pack, item.note].filter(Boolean).join(", ")}</small>}
                    </span>
                    <span className={styles.amount}>
                      <b>{quantity(item.quantity * servings)}</b> {item.unit}
                    </span>
                    <span className={styles.lineCost}>{item.lineCost ? money(item.lineCost * servings) : ""}</span>
                  </li>
                );
              })}
            </ul>
            {total != null && (
              <p className={styles.total}>
                <span>
                  Giá nguyên liệu ước tính
                  <small>Theo giá bán lẻ, chưa tính các nguyên liệu không ghi giá.</small>
                </span>
                <b>{money(total)}</b>
              </p>
            )}
          </section>

          {steps.length > 0 && (
            <section className={styles.block}>
              <h2>Cách làm</h2>
              <ol className={styles.steps}>
                {steps.map((step, index) => {
                  const custom = step.title && !/^bước\s*\d+$/i.test(step.title.trim()) ? step.title : null;
                  return (
                    <li key={index}>
                      {custom && <strong>{custom}</strong>}
                      <p>{step.content}</p>
                      {step.notes && <p className={styles.stepNote}>{step.notes}</p>}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {storage.length > 0 && (
            <section className={styles.block}>
              <h2>Bảo quản</h2>
              {storage.map((text) => (
                <p key={text} className={styles.storage}>
                  {text}
                </p>
              ))}
            </section>
          )}
        </div>
      </div>

      {recipe.related.length > 0 && (
        <section className={styles.related}>
          <h2>Món cùng nhóm</h2>
          <div className={styles.grid}>
            {recipe.related.map((item) => (
              <RecipeCard key={item.slug} recipe={item} />
            ))}
          </div>
        </section>
      )}

      <Dialog.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.lightboxOverlay} />
          <Dialog.Content className={styles.lightbox} aria-describedby={undefined}>
            <Dialog.Title className="sr-only">Ảnh {name}</Dialog.Title>
            <PhotoTrack index={imageIndex} onIndexChange={setImageIndex}>
              {images.map((image) => (
                <div key={image.url} className={styles.lightboxSlide}>
                  <Image src={image.url} alt={image.altText || name} width={1400} height={1050} unoptimized />
                </div>
              ))}
            </PhotoTrack>
            {images.length > 1 && <span className={`${styles.counter} ${styles.lightboxCounter}`}>{imageIndex + 1}/{images.length}</span>}
            <Dialog.Close className={styles.lightboxClose} aria-label="Đóng ảnh">
              <X aria-hidden="true" />
            </Dialog.Close>
            {images.length > 1 && (
              <>
                <button type="button" className={styles.lightboxPrev} onClick={() => move(-1)} aria-label="Ảnh trước">
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button type="button" className={styles.lightboxNext} onClick={() => move(1)} aria-label="Ảnh sau">
                  <ChevronRight aria-hidden="true" />
                </button>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
