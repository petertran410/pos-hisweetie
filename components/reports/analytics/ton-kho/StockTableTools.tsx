"use client";

import { useState } from "react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { ColumnToggle } from "@/components/shared/ColumnToggle";
import type { StockColumn } from "./tonKhoColumns";

const flip = (list: string[], key: string) =>
  list.includes(key) ? list.filter((k) => k !== key) : [...list, key];

/** Ẩn/hiện cột và thu gọn nhóm của `TonKhoTable`. */
export function useStockTable(hiddenByDefault: string[] = []) {
  const [hidden, setHidden] = useState<string[]>(hiddenByDefault);
  // Nhóm mở sẵn hoặc thu gọn sẵn, `flipped` là các nhóm đã bấm ngược lại.
  const [folded, setFolded] = useState(false);
  const [flipped, setFlipped] = useState<string[]>([]);
  return {
    hidden,
    toggleColumn: (key: string) => setHidden((h) => flip(h, key)),
    folded,
    foldAll: () => {
      setFolded((f) => !f);
      setFlipped([]);
    },
    isOpen: (key: string) => flipped.includes(key) === folded,
    toggleGroup: (key: string) => setFlipped((f) => flip(f, key)),
  };
}

/** Nút "Thu gọn nhóm" + "Cột hiển thị" trên bảng. */
export function StockTableTools({
  table,
  columns,
  hasGroups,
}: {
  table: ReturnType<typeof useStockTable>;
  columns: StockColumn[];
  hasGroups: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      {hasGroups && (
        <button
          type="button"
          className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap"
          onClick={table.foldAll}>
          {table.folded ? (
            <ChevronsUpDown className="w-4 h-4" />
          ) : (
            <ChevronsDownUp className="w-4 h-4" />
          )}
          {table.folded ? "Mở các nhóm" : "Thu gọn nhóm"}
        </button>
      )}
      <ColumnToggle
        columns={columns.map((c) => ({
          key: c.key,
          label: c.title,
          visible: !table.hidden.includes(c.key),
        }))}
        onToggle={table.toggleColumn}
      />
    </div>
  );
}
