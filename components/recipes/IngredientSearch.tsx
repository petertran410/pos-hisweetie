"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Loader2, Search, X } from "lucide-react";
import { useDropdownPosition } from "@/components/ui/filters/useDropdownPosition";

interface Props<T extends { id: number }> {
  /** Nhãn mục đang chọn, hiện trong ô khi không tìm */
  selectedLabel: string;
  selectedId?: number;
  disabled?: boolean;
  ariaLabel: string;
  placeholder: string;
  emptyText: string;
  /** Mở danh sách ngay khi bấm vào ô, chưa cần gõ */
  openOnFocus?: boolean;
  items: T[];
  loading: boolean;
  /** Từ khóa sau debounce; null = đang đóng, không cần tải */
  onQueryChange: (query: string | null) => void;
  onSelect: (item?: T) => void;
  renderItem: (item: T) => ReactNode;
}

/**
 * Ô tìm nguyên liệu, cùng kiểu với ô "Tìm hàng hóa" ở trang Bán hàng
 * (components/pos/ProductSearchDropdown.tsx). Danh sách render qua portal nên
 * không bị khung form cắt.
 */
export function IngredientSearch<T extends { id: number }>({
  selectedLabel,
  selectedId,
  disabled,
  ariaLabel,
  placeholder,
  emptyText,
  openOnFocus = false,
  items,
  loading,
  onQueryChange,
  onSelect,
  renderItem,
}: Props<T>) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const listboxId = useId();
  const [active, setActive] = useState(false);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const typed = input.trim();
  const open = active && !disabled && (openOnFocus || !!typed);
  const busy = typed !== query || loading;
  const pos = useDropdownPosition(open, triggerRef, 384, 480);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(typed);
      setHighlightedIndex(-1);
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  useEffect(() => {
    onQueryChange(open && (openOnFocus || query) ? query : null);
  }, [open, openOnFocus, query, onQueryChange]);

  const close = () => {
    setActive(false);
    setInput("");
    setHighlightedIndex(-1);
  };

  useEffect(() => {
    if (!active) return;
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !panelRef.current?.contains(target)) close();
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [active]);

  useEffect(() => {
    itemRefs.current[highlightedIndex]?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex]);

  const select = (item: T) => {
    onSelect(item);
    close();
    inputRef.current?.blur();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Tab") return close();
    if (event.key === "Escape") {
      event.preventDefault();
      if (input) setInput("");
      else {
        close();
        inputRef.current?.blur();
      }
      return;
    }
    if (!open || busy || !items.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((index) => Math.min(index + 1, items.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && highlightedIndex >= 0) {
      event.preventDefault();
      select(items[highlightedIndex]);
    }
  };

  return (
    <div ref={triggerRef} className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        ref={inputRef}
        disabled={disabled}
        value={active ? input : selectedLabel}
        title={active ? undefined : selectedLabel}
        onFocus={() => setActive(true)}
        onChange={(event) => {
          setActive(true);
          setInput(event.target.value);
        }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        autoComplete="off"
        placeholder={selectedLabel || placeholder}
        className="h-[42px] w-full rounded-lg border bg-white pl-9 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-50 disabled:text-gray-500"
      />
      {!disabled && !active && selectedLabel && (
        <button
          type="button"
          onClick={() => {
            onSelect(undefined);
            inputRef.current?.focus();
          }}
          aria-label="Bỏ chọn"
          title="Bỏ chọn"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
          <X className="h-4 w-4" />
        </button>
      )}
      {open &&
        pos &&
        createPortal(
          <div
            id={listboxId}
            ref={panelRef}
            role="listbox"
            // Giữ con trỏ trong ô tìm khi bấm / cuộn danh sách
            onMouseDown={(event) => event.preventDefault()}
            className="fixed z-[1000] overflow-y-auto rounded-lg border bg-white shadow-lg [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-track]:bg-transparent"
            style={{
              left: pos.left,
              top: pos.top,
              width: pos.width,
              maxHeight: pos.maxHeight,
              transform: pos.dropUp ? "translateY(-100%)" : undefined,
            }}>
            {busy ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin text-brand" /> Đang tìm...
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-gray-500">{emptyText}</div>
            ) : (
              items.map((item, index) => (
                <div
                  key={item.id}
                  ref={(element) => {
                    itemRefs.current[index] = element;
                  }}
                  role="option"
                  aria-selected={item.id === selectedId}
                  onClick={() => select(item)}
                  className={`cursor-pointer border-b px-4 py-3 last:border-b-0 hover:bg-gray-50 ${item.id === selectedId ? "bg-brand-soft" : ""} ${index === highlightedIndex ? "ring-2 ring-inset ring-brand" : ""}`}>
                  {renderItem(item)}
                </div>
              ))
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
