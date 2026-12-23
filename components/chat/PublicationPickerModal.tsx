"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, FileText, Loader2, Search, X } from "lucide-react";
import { smaxChatApi } from "@/lib/api/smaxChat";
import { useEscapeClose } from "@/lib/hooks/useEscapeClose";
import type { PublicationFile } from "@/lib/types/smaxChat";
import { norm } from "./QuickInsertMenu";

// Khớp giới hạn tệp đính kèm của backend
const MAX_BYTES = 25 * 1024 * 1024;

const details = (f: PublicationFile) =>
  [
    f.productCode,
    f.publicationDate && `Công bố ${f.publicationDate.slice(0, 10).split("-").reverse().join("/")}`,
    f.size && `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
  ]
    .filter(Boolean)
    .join(" · ");

/** Tìm và tick chọn PDF công bố sản phẩm để gửi kèm tin (tối đa `max` file). */
export function PublicationPickerModal({
  max,
  onPick,
  onClose,
}: {
  max: number;
  onPick: (files: PublicationFile[]) => void;
  onClose: () => void;
}) {
  useEscapeClose(onClose);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<PublicationFile[]>([]);
  const publications = useQuery({
    queryKey: ["chatPublications"],
    queryFn: smaxChatApi.publications,
    staleTime: 5 * 60_000,
  });

  // Khớp mọi từ đã gõ, không phân biệt dấu và thứ tự ("lermao xoai")
  const words = norm(search).split(/\s+/).filter(Boolean);
  const list = (publications.data ?? []).filter((f) => {
    const text = norm(`${f.productCode} ${f.productName} ${f.name}`);
    return words.every((w) => text.includes(w));
  });

  const toggle = (f: PublicationFile) =>
    setSelected((cur) => (cur.some((s) => s.id === f.id) ? cur.filter((s) => s.id !== f.id) : [...cur, f]));

  return createPortal(
    <div className="chat-ui fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gửi công bố sản phẩm"
        className="flex h-[80vh] w-full max-w-2xl flex-col rounded-lg bg-white"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="text-base font-semibold">Gửi công bố sản phẩm</h2>
          <button onClick={onClose} aria-label="Đóng" className="rounded p-1.5 text-gray-500 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="border-b p-3">
          <div className="flex items-center gap-2 rounded-md border px-2.5 focus-within:border-brand">
            <Search className="h-4 w-4 shrink-0 text-gray-400" />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên hàng, mã hàng, tên file…"
              aria-label="Tìm công bố sản phẩm"
              className="h-9 min-w-0 flex-1 text-sm outline-none max-lg:text-base"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {publications.isLoading ? (
            <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-gray-400" />
          ) : publications.isError ? (
            <p className="mt-10 px-5 text-center text-sm text-red-600">
              {(publications.error as Error).message || "Không tải được danh sách công bố"}
            </p>
          ) : !list.length ? (
            <p className="mt-10 px-5 text-center text-sm text-gray-500">
              Không có công bố phù hợp. Chỉ hiện sản phẩm đang hoạt động đã có file PDF công bố.
            </p>
          ) : (
            <ul className="divide-y">
              {list.map((f) => {
                const on = selected.some((s) => s.id === f.id);
                const tooBig = (f.size ?? 0) > MAX_BYTES;
                const locked = tooBig || (!on && selected.length >= max);
                return (
                  <li key={f.id} className={`flex items-center pr-3 ${on ? "bg-cyan-bg" : "hover:bg-gray-50"}`}>
                    <label
                      className={`flex min-w-0 flex-1 items-center gap-3 py-2 pl-5 pr-2 ${
                        locked ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                      }`}>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={locked}
                        onChange={() => toggle(f)}
                        className="h-4 w-4 shrink-0 accent-brand"
                      />
                      {f.productImage ? (
                        <img src={f.productImage} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded border object-cover" />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border bg-gray-50 text-gray-400">
                          <FileText className="h-5 w-5" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm font-medium text-gray-900">{f.productName}</span>
                        <span className="block truncate text-xs text-gray-600">{f.name}</span>
                        <span className="block text-xs text-gray-500">
                          {details(f)}
                          {tooBig && <span className="text-red-600"> · quá 25MB, không gửi được</span>}
                        </span>
                      </span>
                    </label>
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Xem file"
                      aria-label={`Xem file ${f.name}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded text-gray-500 hover:bg-gray-100 hover:text-brand">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {/* Đặt dưới danh sách: hiện ra không đẩy các dòng đang tick */}
        {selected.length > 0 && (
          <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto border-t px-5 py-2">
            {selected.map((f) => (
              <button
                key={f.id}
                onClick={() => toggle(f)}
                title={`Bỏ chọn ${f.productName}`}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-cyan-bg px-2.5 py-1 text-xs text-brand-deep hover:bg-gray-100">
                <span className="truncate">{f.name}</span>
                <X className="h-3 w-3 shrink-0" />
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 border-t px-5 py-3 text-sm">
          <span className="text-gray-500">
            Đã chọn {selected.length}/{max}
          </span>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-md bg-gray-100 px-4 py-2 hover:bg-gray-200">
              Hủy
            </button>
            <button
              onClick={() => {
                onPick(selected);
                onClose();
              }}
              disabled={!selected.length}
              className="rounded-md bg-brand px-4 py-2 font-medium text-white disabled:opacity-50">
              Chèn vào tin
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
