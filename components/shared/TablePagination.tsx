"use client";

import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { PAGE_SIZE_OPTIONS } from "@/lib/hooks/usePageSize";
import { formatNumber } from "@/lib/utils";

export interface TablePaginationProps {
  /** Trang hiện tại, đếm từ 1. */
  page: number;
  /** Tổng số bản ghi. */
  total: number;
  /** Số dòng mỗi trang. */
  limit: number;
  onPageChange: (page: number) => void;
  /** Không truyền thì không có ô chọn số dòng. Nhớ đưa trang về 1 khi đổi. */
  onLimitChange?: (limit: number) => void;
  /** Mặc định `PAGE_SIZE_OPTIONS` (10, 15, 20, 50, 100). */
  limitOptions?: number[];
  /** Đơn vị sau tổng, ví dụ "hóa đơn". Mặc định "dòng". */
  unit?: string;
  /** Khi API trả sẵn tổng số trang. Mặc định tính từ total / limit. */
  totalPages?: number;
  /** "sm": modal, tab trong dòng chi tiết, panel hẹp. */
  size?: "md" | "sm";
  /** Ẩn hẳn khi chỉ có 1 trang. Mặc định: bật với "sm", tắt với "md". */
  hideOnSinglePage?: boolean;
  /** Đang tải trang mới: hiện spinner nhỏ và khóa các nút. */
  loading?: boolean;
  /** true (mặc định): thanh chân bảng có viền trên, nền trắng. false: nằm trơn trong danh sách. */
  framed?: boolean;
}

/**
 * Phân trang phía client: cắt mảng theo trang. Trang vượt quá (dữ liệu vừa co
 * lại) thì lấy trang cuối, nên không bao giờ ra trang trống.
 */
export function paginate<T>(items: T[], page: number, limit: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / Math.max(1, limit)));
  const current = Math.min(Math.max(1, page), totalPages);
  return {
    pageItems: items.slice((current - 1) * limit, current * limit),
    page: current,
    total: items.length,
    totalPages,
  };
}

type PageItem = number | "…";

/**
 * Dãy số trang luôn đủ 7 ô khi có hơn 7 trang (trang đầu, trang cuối, trang
 * hiện tại ± 1, dấu …) để thanh không co giãn khi chuyển trang.
 */
export function getPageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (page <= 4) return [1, 2, 3, 4, 5, "…", totalPages];
  if (page >= totalPages - 3) {
    return [
      1,
      "…",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }
  return [1, "…", page - 1, page, page + 1, "…", totalPages];
}

// Dưới md to hơn để dễ bấm bằng tay (size="sm" dùng cả trên điện thoại).
const arrowClass =
  "flex h-9 w-9 md:h-7 md:w-7 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

const touchButtonClass =
  "flex h-9 items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 transition-colors active:bg-gray-50 disabled:opacity-40";

/** Thanh phân trang dùng chung cho mọi bảng, danh sách, modal và tab. */
export function TablePagination({
  page,
  total,
  limit,
  onPageChange,
  onLimitChange,
  limitOptions = PAGE_SIZE_OPTIONS,
  unit = "dòng",
  totalPages: totalPagesProp,
  size = "md",
  hideOnSinglePage = size === "sm",
  loading = false,
  framed = true,
}: TablePaginationProps) {
  const totalPages = Math.max(
    1,
    totalPagesProp ?? Math.ceil(total / Math.max(1, limit)),
  );
  const current = Math.min(Math.max(1, page), totalPages);

  if (hideOnSinglePage && totalPages <= 1) return null;

  const goTo = (target: number) => {
    const next = Math.min(Math.max(1, target), totalPages);
    if (next !== current) onPageChange(next);
  };
  const atStart = loading || current <= 1;
  const atEnd = loading || current >= totalPages;

  const from = total > 0 ? (current - 1) * limit + 1 : 0;
  const to = Math.min(current * limit, total);
  const info = (
    <span className="flex items-center gap-1.5 whitespace-nowrap text-xs tabular-nums text-gray-500">
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />}
      {total > 0 ? (
        <>
          <span className="font-medium text-gray-700">
            {formatNumber(from)}–{formatNumber(to)}
          </span>
          <span>
            / {formatNumber(total)} {unit}
          </span>
        </>
      ) : (
        <span>0 {unit}</span>
      )}
    </span>
  );

  const prevButton = (
    <button
      type="button"
      aria-label="Trang trước"
      title="Trang trước"
      onClick={() => goTo(current - 1)}
      disabled={atStart}
      className={arrowClass}>
      <ChevronLeft className="h-4 w-4" />
    </button>
  );
  const nextButton = (
    <button
      type="button"
      aria-label="Trang sau"
      title="Trang sau"
      onClick={() => goTo(current + 1)}
      disabled={atEnd}
      className={arrowClass}>
      <ChevronRight className="h-4 w-4" />
    </button>
  );

  if (size === "sm") {
    return (
      <nav
        aria-label="Phân trang"
        className={`flex shrink-0 items-center justify-between gap-3 ${
          framed ? "border-t bg-white px-3 py-2" : "py-2"
        }`}>
        {info}
        <div className="flex items-center gap-1">
          {prevButton}
          <span className="min-w-12 text-center text-xs font-medium tabular-nums text-gray-600">
            {current} / {totalPages}
          </span>
          {nextButton}
        </div>
      </nav>
    );
  }

  // Giữ được số dòng đang dùng dù trang gọi truyền danh sách không có nó.
  const sizeOptions = (
    limitOptions.includes(limit) ? limitOptions : [...limitOptions, limit]
  )
    .slice()
    .sort((a, b) => a - b)
    .map((option) => ({ value: String(option), label: String(option) }));

  const pageButtons = (
    <div className="flex items-center gap-0.5">
      {prevButton}
      {getPageItems(current, totalPages).map((item, index) =>
        item === "…" ? (
          <span
            key={`gap-${index}`}
            className="flex h-7 w-7 select-none items-center justify-center text-xs text-gray-400">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-label={`Trang ${item}`}
            aria-current={item === current ? "page" : undefined}
            onClick={() => goTo(item)}
            disabled={loading && item !== current}
            className={`h-7 min-w-7 rounded-md px-1.5 text-xs font-medium tabular-nums transition-colors ${
              item === current
                ? "bg-brand text-white shadow-sm"
                : "text-gray-600 hover:bg-gray-100 disabled:opacity-40"
            }`}>
            {formatNumber(item)}
          </button>
        ),
      )}
      {nextButton}
    </div>
  );

  return (
    <nav
      aria-label="Phân trang"
      className={`shrink-0 ${framed ? "border-t bg-white px-4 py-2.5" : "py-3"}`}>
      {/* Màn hình vừa trở lên: số dòng | các trang (giữa) | đang xem / tổng */}
      {onLimitChange ? (
        <div className="hidden grid-cols-[1fr_auto_1fr] items-center gap-4 md:grid">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span>Hiển thị</span>
            <div className="w-16">
              <FilterSearchableSelect
                size="xs"
                options={sizeOptions}
                value={String(limit)}
                onChange={(value) => {
                  const next = Number(value);
                  if (next > 0 && next !== limit) onLimitChange(next);
                }}
                searchable={false}
                allowDeselect={false}
                showClearOption={false}
              />
            </div>
            <span>/ trang</span>
          </div>
          {pageButtons}
          <div className="flex justify-end">{info}</div>
        </div>
      ) : (
        <div className="hidden items-center justify-between gap-4 md:flex">
          {info}
          {pageButtons}
        </div>
      )}

      {/* Điện thoại: nút to, dễ bấm */}
      <div className="flex items-center justify-center gap-3 md:hidden">
        <button
          type="button"
          onClick={() => goTo(current - 1)}
          disabled={atStart}
          className={touchButtonClass}>
          <ChevronLeft className="h-4 w-4" />
          Trước
        </button>
        <span className="min-w-16 text-center text-sm font-medium tabular-nums text-gray-600">
          {current} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => goTo(current + 1)}
          disabled={atEnd}
          className={touchButtonClass}>
          Sau
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
