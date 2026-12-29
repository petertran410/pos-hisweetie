"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Star, X } from "lucide-react";
import type { RecipeMediaPayload } from "@/lib/api/recipes";
import { ImageLightbox } from "@/components/products/ProductImageGallery";

const DRAG_THRESHOLD = 6;

const moveItem = <T,>(items: T[], from: number, to: number) => {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** Ảnh công thức: ảnh đầu là ảnh đại diện (hiện lớn), các ảnh sau xếp ô nhỏ. Kéo thả để đổi thứ tự. */
export function RecipeImages({
  images,
  editable,
  uploading,
  onUpload,
  onChange,
}: {
  images: RecipeMediaPayload[];
  editable: boolean;
  uploading: boolean;
  onUpload: (files: File[]) => void;
  onChange: (images: RecipeMediaPayload[]) => void;
}) {
  const [viewIndex, setViewIndex] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  const press = useRef<{ index: number; x: number; y: number } | null>(null);
  const justDragged = useRef(false);
  // Đọc lúc thả tay: kéo nhanh thì state của lần di chuyển cuối chưa kịp render
  const dragRef = useRef<{ from: number; over: number } | null>(null);
  const updateDrag = (next: { from: number; over: number } | null) => {
    dragRef.current = next;
    setDrag(next);
  };
  const sortable = editable && images.length > 1;

  const move = (from: number, to: number) => {
    if (from !== to && to >= 0 && to < images.length) onChange(moveItem(images, from, to));
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const start = press.current;
    if (!start) return;
    if (!dragRef.current && Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_THRESHOLD) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-image-index]");
    const over = target ? Number(target.dataset.imageIndex) : start.index;
    if (dragRef.current?.over !== over) updateDrag({ from: start.index, over });
  };
  const endPress = (drop: boolean) => {
    const dropped = dragRef.current;
    if (dropped) {
      justDragged.current = true;
      // Click của chính lần thả này đến ngay sau đó; sau nhịp này thì bấm bình thường
      setTimeout(() => (justDragged.current = false), 0);
      if (drop) move(dropped.from, dropped.over);
    }
    press.current = null;
    updateDrag(null);
  };

  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-gray-700">Ảnh ({images.length})</h3>
      <div className="grid select-none grid-cols-4 gap-2">
        {images.map((image, index) => {
          const cover = index === 0;
          const isTarget = drag && drag.over === index && drag.from !== index;
          return (
            <div
              key={`${image.fileUrl}-${index}`}
              data-image-index={index}
              className={`group relative overflow-hidden rounded-lg border bg-gray-50 ${cover ? "col-span-4 aspect-[4/3]" : "aspect-square"} ${isTarget ? "ring-2 ring-brand" : ""} ${drag?.from === index ? "opacity-40" : ""}`}>
              <button
                type="button"
                onClick={() => {
                  if (!justDragged.current) setViewIndex(index);
                }}
                onPointerDown={(event) => {
                  // Cảm ứng: chỉ kéo từ ô nhỏ, để vuốt trên ảnh lớn vẫn cuộn được trang
                  if (!sortable || event.button !== 0 || (cover && event.pointerType !== "mouse")) return;
                  press.current = { index, x: event.clientX, y: event.clientY };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={onPointerMove}
                onPointerUp={() => endPress(true)}
                onPointerCancel={() => endPress(false)}
                onKeyDown={(event) => {
                  if (!sortable || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
                  event.preventDefault();
                  const to = index + (event.key === "ArrowLeft" ? -1 : 1);
                  move(index, to);
                  const grid = event.currentTarget.closest(".grid");
                  requestAnimationFrame(() => grid?.querySelector<HTMLElement>(`[data-image-index="${to}"] button`)?.focus());
                }}
                aria-label={`Xem lớn ảnh ${index + 1}${cover ? " (ảnh đại diện)" : ""}`}
                title={sortable ? "Bấm để xem lớn, kéo để đổi thứ tự" : "Bấm để xem lớn"}
                className={`relative block h-full w-full cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${sortable && !cover ? "touch-none" : ""}`}>
                <Image
                  unoptimized
                  fill
                  draggable={false}
                  sizes={cover ? "360px" : "90px"}
                  src={image.fileUrl}
                  alt={image.altText || image.fileName || `Ảnh ${index + 1}`}
                  className={cover ? "object-contain" : "object-cover"}
                />
              </button>
              {cover && (
                <span className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-xs font-medium text-white">
                  <Star className="h-3 w-3 fill-current" /> Ảnh đại diện
                </span>
              )}
              {editable && !cover && (
                <button
                  type="button"
                  onClick={() => move(index, 0)}
                  aria-label={`Đặt ảnh ${index + 1} làm ảnh đại diện`}
                  title="Đặt làm ảnh đại diện"
                  className="absolute bottom-1 left-1 flex h-7 w-7 items-center justify-center rounded-full border bg-white text-gray-600 hover:text-brand [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100">
                  <Star className="h-3.5 w-3.5" />
                </button>
              )}
              {editable && (
                <button
                  type="button"
                  onClick={() => onChange(images.filter((_, i) => i !== index))}
                  aria-label={`Xóa ảnh ${index + 1}`}
                  title="Xóa ảnh"
                  className={`absolute right-1 top-1 flex items-center justify-center rounded-full border bg-white text-red-600 hover:bg-red-50 ${cover ? "h-8 w-8" : "h-7 w-7 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100"}`}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          );
        })}
        {editable && (
          <label
            className={`flex items-center justify-center gap-1 rounded-lg border border-dashed text-center text-xs font-medium text-gray-600 focus-within:ring-2 focus-within:ring-brand ${images.length ? "aspect-square flex-col" : "col-span-4 gap-2 py-8 text-sm"} ${uploading ? "opacity-60" : "cursor-pointer hover:border-brand hover:text-brand"}`}>
            <ImagePlus className="h-5 w-5" />
            {uploading ? "Đang tải..." : "Thêm ảnh"}
            <input
              type="file"
              multiple
              accept="image/*"
              disabled={uploading}
              onChange={(event) => {
                onUpload(Array.from(event.target.files || []));
                event.target.value = "";
              }}
              className="sr-only"
            />
          </label>
        )}
      </div>
      {!editable && images.length === 0 && <p className="text-sm text-gray-400">Chưa có ảnh.</p>}
      {sortable && <p className="mt-2 text-xs text-gray-500">Kéo ảnh để đổi thứ tự. Khách thấy ảnh đại diện ở danh sách món.</p>}

      {viewIndex !== null && images[viewIndex] && (
        <ImageLightbox
          images={images.map((image, index) => ({ preview: image.fileUrl, isPrimary: index === 0 }))}
          index={viewIndex}
          primaryLabel="ảnh đại diện"
          onIndexChange={setViewIndex}
          onSetPrimary={
            editable
              ? (index) => {
                  move(index, 0);
                  setViewIndex(0);
                }
              : undefined
          }
          onClose={() => setViewIndex(null)}
        />
      )}
    </div>
  );
}
