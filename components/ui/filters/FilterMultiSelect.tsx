"use client";

import { useState, useEffect, useRef, useMemo, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search, X } from "lucide-react";
import { useDropdownPosition } from "./useDropdownPosition";
import { foldSearch } from "./foldSearch";

export interface FilterOption {
  value: string;
  label: string;
  group?: string;
  /** Hiện nhưng không chọn được; `hint` nói lý do. */
  disabled?: boolean;
  hint?: string;
}

interface FilterMultiSelectProps {
  options: FilterOption[];
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  /** Bật ô tìm kiếm bên trong (mặc định true). Tắt cho list ngắn như status. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Nhãn khi chọn nhiều: (n) => string. Mặc định "Đã chọn n". */
  multiLabel?: (count: number) => string;
  /** Chiều rộng mong muốn của panel, tự co lại theo viewport. */
  panelWidth?: number;
  /** Nút phụ ở cuối mỗi dòng (vd nút sửa). Click vào không toggle chọn. */
  renderOptionAction?: (option: FilterOption) => ReactNode;
  /** Ẩn lựa chọn `disabled` cho tới khi gõ tìm (tìm vẫn ra, kèm lý do). */
  hideDisabledUntilSearch?: boolean;
  /** "form": ô cao như ô nhập trong form (giống FilterSearchableSelect size="form"). */
  size?: "filter" | "form";
}

/**
 * Dropdown multi-select (checkbox) + ô tìm kiếm tùy chọn, tự lật hướng mở
 * (lên/xuống) theo khoảng trống viewport, render qua portal.
 */
export function FilterMultiSelect({
  options,
  values,
  onChange,
  placeholder = "Tất cả",
  searchable = true,
  searchPlaceholder = "Tìm kiếm...",
  multiLabel = (n) => `Đã chọn ${n}`,
  panelWidth,
  size = "filter",
  renderOptionAction,
  hideDisabledUntilSearch = false,
}: FilterMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const PANEL_MAX_H = 280;
  const pos = useDropdownPosition(open, triggerRef, PANEL_MAX_H, panelWidth);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        ref.current &&
        !ref.current.contains(t) &&
        panelRef.current &&
        !panelRef.current.contains(t)
      ) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => {
    // Panel chỉ được render sau khi tính xong vị trí (pos) → focus khi đã có panel.
    if (open && searchable && pos) searchInputRef.current?.focus();
  }, [open, searchable, !!pos]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const q = foldSearch(search.trim());
    if (!q)
      return hideDisabledUntilSearch
        ? options.filter((o) => !o.disabled)
        : options;
    return options.filter((o) => foldSearch(o.label).includes(q));
  }, [options, search, hideDisabledUntilSearch]);

  const selectedLabels = useMemo(
    () => options.filter((o) => values.includes(o.value)).map((o) => o.label),
    [options, values],
  );

  const toggle = (v: string) => {
    if (options.find((o) => o.value === v)?.disabled) return;
    onChange(
      values.includes(v) ? values.filter((x) => x !== v) : [...values, v],
    );
  };

  const summary =
    selectedLabels.length === 0
      ? placeholder
      : selectedLabels.length === 1
        ? selectedLabels[0]
        : multiLabel(selectedLabels.length);

  return (
    <div className="relative" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 border rounded-lg cursor-pointer transition-colors select-none bg-white ${
          size === "form"
            ? "min-h-10 px-3 py-2 text-base sm:text-sm text-left"
            : "px-2 py-1 text-sm"
        } ${
          open ? "border-brand ring-2 ring-brand-soft" : "hover:border-gray-400"
        }`}>
        <span
          className={`truncate ${
            selectedLabels.length ? "text-gray-800" : "text-gray-400"
          }`}>
          {summary}
        </span>
        <div className="flex items-center gap-1 flex-shrink-0 ml-2">
          {values.length > 0 && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange([]);
              }}
              className="text-gray-300 hover:text-gray-500 p-0.5 rounded">
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            className="fixed bg-white border border-gray-200 rounded-xl shadow-lg z-[1000] flex flex-col overflow-hidden"
            style={{
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              ...(pos.dropUp
                ? { top: pos.top, transform: "translateY(-100%)" }
                : { top: pos.top }),
            }}>
            {searchable && (
              <div className="p-2 border-b border-gray-100 bg-white">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                  <input
                    ref={searchInputRef}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full pl-8 pr-2 py-1.5 text-sm border rounded-md focus:outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>
              </div>
            )}

            <div className="overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
              {filtered.length === 0 ? (
                <div className="px-3 py-4 text-sm text-gray-400 text-center">
                  Không tìm thấy
                </div>
              ) : (
                filtered.map((opt, idx) => {
                  const checked = values.includes(opt.value);
                  const showGroup =
                    opt.group && opt.group !== filtered[idx - 1]?.group;
                  return (
                    <div key={opt.value}>
                      {showGroup && (
                        <div className="border-t border-gray-100 bg-gray-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500 first:border-t-0">
                          {opt.group}
                        </div>
                      )}
                      <div
                        className={`flex items-center transition-colors ${
                          checked ? "bg-brand-soft" : "hover:bg-gray-50"
                        } ${idx > 0 && !showGroup ? "border-t border-gray-50" : ""}`}>
                        <button
                          type="button"
                          disabled={opt.disabled}
                          onClick={() => toggle(opt.value)}
                          title={opt.hint}
                          className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 text-sm text-left disabled:cursor-not-allowed">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={opt.disabled}
                            onChange={() => {}}
                            className="w-3.5 h-3.5 accent-brand flex-shrink-0"
                          />
                          <span
                            title={opt.label}
                            className={`flex-1 truncate ${
                              opt.disabled
                                ? "text-gray-400"
                                : checked
                                  ? "text-brand-dark font-medium"
                                  : "text-gray-700"
                            }`}>
                            {opt.label}
                          </span>
                          {opt.hint && (
                            <span className="flex-shrink-0 text-xs text-gray-400">
                              {opt.hint}
                            </span>
                          )}
                          {checked && (
                            <Check className="w-3.5 h-3.5 text-brand flex-shrink-0" />
                          )}
                        </button>
                        {renderOptionAction?.(opt)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
