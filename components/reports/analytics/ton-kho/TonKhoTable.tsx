"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight } from "lucide-react";
import { TablePagination, paginate } from "@/components/shared/TablePagination";
import type { StockColumn } from "./tonKhoColumns";
import {
  sortStockGroups,
  type StockGroup,
  type StockLine,
} from "./tonKhoGroups";

// Khu Báo cáo luôn nền sáng (.palette-orig) nên dùng biến --dt-color-*, biến --dt-* còn theo bảng màu ngoài.
const HEAD_BG = "var(--dt-color-bg-soft)";
const GROUP_BG = "var(--dt-color-cyan-bg)";
const BORDER = { borderColor: "var(--dt-color-border)" };

/** Vài mã đầu là đủ nhận ra nhóm, có nhóm tới gần trăm mã. */
const CODES_SHOWN = 4;
const listCodes = (codes: string[]) =>
  codes.length > CODES_SHOWN
    ? `${codes.slice(0, CODES_SHOWN).join(", ")} và ${codes.length - CODES_SHOWN} mã khác`
    : codes.join(", ");

/** Bảng so tồn POS với Misa: tiêu đề 2 tầng (kho › POS, Misa, Lệch), mỗi Mã Misa 1 dòng gộp. */
export function TonKhoTable({
  columns,
  groups,
  totals,
  isOpen,
  onToggle,
  pageSize,
  onPageSizeChange,
}: {
  columns: StockColumn[];
  groups: StockGroup[];
  totals: StockLine | null;
  isOpen: (key: string) => boolean;
  onToggle: (key: string) => void;
  pageSize: number;
  onPageSizeChange: (n: number) => void;
}) {
  // Danh sách mới (đổi bộ lọc, tải lại) thì tự về trang 1.
  const [pageState, setPageState] = useState({ groups, page: 1 });
  const setPage = (page: number) => setPageState({ groups, page });
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(
    null,
  );

  const sorted = useMemo(() => {
    const column = sort && columns.find((c) => c.key === sort.key);
    return column ? sortStockGroups(groups, column.value, sort.dir) : groups;
  }, [groups, columns, sort]);
  const { pageItems, total, page } = paginate(
    sorted,
    pageState.groups === groups ? pageState.page : 1,
    pageSize,
  );

  // Các cột liền nhau cùng `group` nằm dưới 1 tiêu đề; nhóm chỉ còn 1 cột thì ghi tên đầy đủ.
  const heads: StockColumn[][] = [];
  for (const c of columns) {
    const last = heads[heads.length - 1];
    if (c.group && last?.[0].group === c.group) last.push(c);
    else heads.push([c]);
  }
  const startsGroup = new Set(
    heads.filter(([c]) => c.group).map(([c]) => c.key),
  );
  const divider = (c: StockColumn) =>
    startsGroup.has(c.key) ? "border-l" : "";
  const sticky = (i: number) => (i === 0 ? "sticky left-0" : "");

  const sortButton = (c: StockColumn, label: string) => (
    <button
      type="button"
      title={c.hint}
      className="inline-flex items-center gap-1 hover:text-brand"
      onClick={() => {
        setPage(1);
        setSort((s) => {
          const start = c.numeric ? "desc" : "asc";
          if (s?.key !== c.key) return { key: c.key, dir: start };
          if (s.dir !== start) return null;
          return { key: c.key, dir: start === "desc" ? "asc" : "desc" };
        });
      }}>
      {label}
      {sort?.key === c.key &&
        (sort.dir === "asc" ? (
          <ArrowUp className="w-3 h-3" />
        ) : (
          <ArrowDown className="w-3 h-3" />
        ))}
    </button>
  );

  const content = (c: StockColumn, line: StockLine): ReactNode => {
    const v = c.value(line);
    return c.render ? c.render(v, line) : (v ?? "");
  };

  const cells = (line: StockLine, first: ReactNode, background?: string) =>
    columns.map((c, i) => (
      <td
        key={c.key}
        className={`px-2.5 border-b ${line.kind === "child" ? "py-1" : "py-2"} ${
          c.numeric ? "text-right dt-mono whitespace-nowrap" : ""
        } ${divider(c)} ${sticky(i)} ${
          i === 0 && !background ? "bg-white group-hover:bg-gray-50" : ""
        }`}
        style={{ ...BORDER, background }}>
        {i === 0 ? first : content(c, line)}
      </td>
    ));

  return (
    <div className="space-y-2">
      <div
        className="border rounded-lg overflow-auto max-h-[700px]"
        style={BORDER}>
        <table className="w-full text-[12.5px] border-separate border-spacing-0">
          <thead
            className="sticky top-0 z-20 text-[12px]"
            style={{ color: "var(--dt-color-text-secondary)" }}>
            <tr>
              {heads.map((group, i) => {
                const [c] = group;
                return group.length === 1 ? (
                  <th
                    key={c.key}
                    rowSpan={2}
                    className={`px-2.5 py-2 font-semibold border-b align-bottom whitespace-nowrap ${
                      c.numeric ? "text-right" : "text-left"
                    } ${divider(c)} ${sticky(i)}`}
                    style={{ ...BORDER, background: HEAD_BG }}>
                    {sortButton(c, c.title)}
                  </th>
                ) : (
                  <th
                    key={c.key}
                    colSpan={group.length}
                    className="px-2.5 pt-2 pb-1 font-bold text-center border-b border-l whitespace-nowrap"
                    style={{
                      ...BORDER,
                      background: HEAD_BG,
                      color: "var(--dt-color-text)",
                    }}>
                    {c.group}
                  </th>
                );
              })}
            </tr>
            <tr>
              {heads
                .filter((group) => group.length > 1)
                .flat()
                .map((c) => (
                  <th
                    key={c.key}
                    className={`px-2.5 py-1.5 font-medium text-right border-b whitespace-nowrap ${divider(c)}`}
                    style={{ ...BORDER, background: HEAD_BG }}>
                    {sortButton(c, c.label)}
                  </th>
                ))}
            </tr>
          </thead>
          <tbody>
            {!pageItems.length && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="p-6 text-center"
                  style={{ color: "var(--dt-color-text-muted)" }}>
                  Không có sản phẩm nào khớp bộ lọc
                </td>
              </tr>
            )}
            {pageItems.map(({ key, head, children, hiddenCodes }) => {
              if (!children.length)
                return (
                  <tr key={key} className="group hover:bg-gray-50">
                    {cells(head, head.code)}
                  </tr>
                );
              const open = isOpen(key);
              return (
                <Fragment key={key}>
                  <tr className="font-semibold">
                    {cells(
                      head,
                      <button
                        type="button"
                        aria-expanded={open}
                        title={open ? "Thu gọn nhóm" : "Xem từng mã"}
                        className="flex items-center gap-1 whitespace-nowrap hover:text-brand"
                        onClick={() => onToggle(key)}>
                        {open ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                        {children.length} mã
                      </button>,
                      GROUP_BG,
                    )}
                  </tr>
                  {open &&
                    children.map((line) => (
                      <tr
                        key={line.code}
                        className="group hover:bg-gray-50"
                        style={{ color: "var(--dt-color-text-secondary)" }}>
                        {cells(
                          line,
                          <span className="pl-[18px]">{line.code}</span>,
                        )}
                      </tr>
                    ))}
                  {hiddenCodes.length > 0 && (
                    <tr>
                      <td
                        colSpan={columns.length}
                        className="pl-7 pr-2.5 py-1 border-b text-[11.5px] italic"
                        style={{
                          ...BORDER,
                          color: "var(--dt-color-text-muted)",
                        }}>
                        Dòng gộp đã tính cả mã đang bị bộ lọc ẩn:{" "}
                        {listCodes(hiddenCodes)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
          {totals && (
            <tfoot className="sticky bottom-0 z-10 font-bold">
              <tr>{cells(totals, "Tổng", HEAD_BG)}</tr>
            </tfoot>
          )}
        </table>
      </div>
      <TablePagination
        page={page}
        total={total}
        limit={pageSize}
        unit="mặt hàng"
        onPageChange={setPage}
        onLimitChange={(n) => {
          onPageSizeChange(n);
          setPage(1);
        }}
        framed={false}
      />
    </div>
  );
}
