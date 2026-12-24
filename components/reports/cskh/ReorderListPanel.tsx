"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Loader2, Search, Sparkles } from "lucide-react";
import { CodeLink } from "@/components/shared/CodeLink";
import { FullMoney, Money } from "@/components/reports/Money";
import { TablePagination } from "@/components/shared/TablePagination";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { useCustomerGroups } from "@/lib/hooks/useCustomerGroups";
import { useCan } from "@/lib/hooks/useCan";
import { useAuthStore } from "@/lib/store/auth";
import { useChatSidebarStore } from "@/lib/store/chatSidebar";
import {
  useReorderList,
  useReorderSales,
} from "@/lib/hooks/useCustomerReorder";
import {
  customerReorderApi,
  type ReorderFilter,
  type ReorderProduct,
  type ReorderRow,
  type ReorderSort,
} from "@/lib/api/customerReorder";

const vnDate = (d: string) =>
  `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const vnDateTime = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 7 * 3_600_000).toISOString();
  return `${d.slice(8, 10)}/${d.slice(5, 7)} ${d.slice(11, 16)}`;
};
const CHANNEL_LABEL: Record<string, string> = {
  pos_chat: "chat POS",
  salo: "Salo",
  manual: "đánh dấu tay",
};

const num = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: n < 1 ? 2 : 1 });
const amount = (n: number, unit: string | null) =>
  unit ? `${num(n)} ${unit}` : num(n);

/** Còn mấy ngày là hết hàng (ước tính): sắp hết → xanh, đã hết → vàng, hết lâu (quá 1 lần số ngày đủ dùng) → đỏ. */
function RunOutBadge({ p }: { p: ReorderProduct }) {
  const tone =
    p.daysLeft > 0
      ? "bg-cyan-bg text-brand-deep ring-cyan-200"
      : p.ratio >= 2
        ? "bg-red-50 text-red-700 ring-red-200"
        : "bg-amber-50 text-amber-700 ring-amber-200";
  const label =
    p.daysLeft > 0
      ? `Còn ${p.daysLeft} ngày`
      : p.daysLeft === 0
        ? "Hết hôm nay"
        : `Đã hết ${-p.daysLeft} ngày`;
  return (
    <span
      title={`Dự kiến hết hàng ${vnDate(p.runOutAt)}`}
      className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ring-1 ${tone}`}
    >
      {label}
    </span>
  );
}

const MAX_SHOWN = 3;

const SORT_OPTIONS: { value: ReorderSort; label: string }[] = [
  { value: "late", label: "Trễ nhất so với lượng hàng" },
  { value: "run_out", label: "Hết hàng lâu nhất" },
  { value: "consumption", label: "Tiêu thụ nhiều nhất (đ/ngày)" },
  { value: "items", label: "Nhiều món cần nhắc nhất" },
  { value: "last_purchase", label: "Lâu chưa mua nhất" },
];

const money = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr đ`
    : `${Math.round(n / 1000).toLocaleString("vi-VN")}k đ`;

/** Món sắp hết / đã hết (trễ nhất trước) trên dòng thu gọn: 3 món đầu; "+n món" mở chi tiết dòng để xem hết. */
function ProductsSummary({
  products,
  detailId,
  expanded,
  onToggle,
}: {
  products: ReorderProduct[];
  detailId: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  if (!products.length) return <span className="text-xs text-gray-400">—</span>;
  return (
    <ul className="space-y-1.5">
      {products.slice(0, MAX_SHOWN).map((p) => (
        <li key={p.productId} className="flex items-center gap-2">
          <RunOutBadge p={p} />
          <span className="min-w-0 truncate text-gray-800" title={`${p.code} · ${p.name}`}>
            {p.name}
          </span>
        </li>
      ))}
      {products.length > MAX_SHOWN && (
        <li>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            aria-expanded={expanded}
            aria-controls={detailId}
            className="rounded text-xs font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            {expanded ? "Thu gọn" : `+${products.length - MAX_SHOWN} món`}
          </button>
        </li>
      )}
    </ul>
  );
}

/** Ô chọn có trạng thái "chọn một phần" (checkbox HTML không có thuộc tính indeterminate). */
function SelectAll({ checked, partial, onChange, label }: { checked: boolean; partial: boolean; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = partial;
  }, [partial]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={label}
      className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-brand"
    />
  );
}

/**
 * Chi tiết dòng: thông tin liên hệ / lịch sử nhắc của khách + bảng mọi món sắp hết kèm cách ước tính.
 * `onRemind` (có quyền gửi tin, khách đang cần nhắc): nhắc từng món, các món đã chọn, hoặc tất cả.
 */
function RowDetail({ row, onRemind }: { row: ReorderRow; onRemind?: (productIds: number[]) => void }) {
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const ids = row.products.map((p) => p.productId);
  const allPicked = ids.length > 0 && ids.every((id) => picked.has(id));
  const togglePick = (id: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const pickedIds = ids.filter((id) => picked.has(id));

  const facts: [string, React.ReactNode][] = [
    ["Điện thoại", row.phone ?? <span className="text-gray-400">Chưa có</span>],
    ["Chi nhánh", row.branchName ?? <span className="text-gray-400">—</span>],
    ["Mua gần nhất", `${vnDate(row.lastPurchaseAt)} · ${row.purchaseDays} ngày mua trong 12 tháng`],
    [
      "Lần nhắc gần nhất",
      row.lastReminder
        ? `${vnDateTime(row.lastReminder.sentAt)} · ${row.lastReminder.userName ?? "—"} · ${
            CHANNEL_LABEL[row.lastReminder.channel] ?? row.lastReminder.channel
          }`
        : "Chưa nhắc",
    ],
  ];
  if (row.valuePerDay !== null)
    facts.push([
      "Tiêu thụ ước tính",
      <>
        ~{money(row.valuePerDay)}/ngày (giá niêm yết)
        <FullMoney of={row.valuePerDay} fmt={money} locale="vi-VN" />
      </>,
    ]);
  if (row.openOrderCount > 0) facts.push(["Đơn đang mở", `${row.openOrderCount} đơn`]);
  return (
    // Bảng ngoài có thể rộng hơn khung nhìn (cuộn ngang): ghim chi tiết vừa khung (100cqw của vùng cuộn)
    <div className="sticky left-0 space-y-3 px-4 py-3" style={{ width: "calc(100cqw - 2px)" }}>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-x-6 gap-y-1.5 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-gray-500">{label}</dt>
            <dd className="text-gray-800 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {row.products.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          {onRemind && (
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-3 py-2">
              <p className="mr-auto text-xs text-gray-600" aria-live="polite">
                {pickedIds.length ? (
                  <>
                    Đã chọn <span className="font-medium text-gray-800 tabular-nums">{pickedIds.length}</span>/
                    {ids.length} món
                  </>
                ) : (
                  "Chọn món để AI soạn tin nhắc riêng các món đó"
                )}
              </p>
              <button
                type="button"
                disabled={!pickedIds.length}
                onClick={() => onRemind(pickedIds)}
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-brand px-3 text-xs font-medium text-brand hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-400 disabled:hover:bg-transparent">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Nhắc {pickedIds.length || ""} món đã chọn
              </button>
              <button
                type="button"
                onClick={() => onRemind(ids)}
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg bg-brand px-3 text-xs font-medium text-white hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Nhắc tất cả {ids.length} món
              </button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Các món sắp hết hàng của {row.name}</caption>
              <thead className="bg-gray-50 text-xs text-gray-500 whitespace-nowrap">
                <tr className="text-left">
                  {onRemind && (
                    <th scope="col" className="w-10 py-2 pl-3">
                      <SelectAll
                        checked={allPicked}
                        partial={!allPicked && pickedIds.length > 0}
                        onChange={() => setPicked(allPicked ? new Set() : new Set(ids))}
                        label="Chọn tất cả món"
                      />
                    </th>
                  )}
                  <th scope="col" className="px-3 py-2 font-medium">
                    Sản phẩm
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Tình trạng
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium text-right">
                    Lần mua cuối
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium text-right">
                    SL lần cuối
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2 font-medium text-right"
                    title="Số lượng đã mua (trừ lần cuối) chia số ngày từ lần mua đầu tới lần cuối">
                    Dùng TB/ngày
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2 font-medium text-right"
                    title="Dùng TB/ngày × giá niêm yết của món">
                    Tiền hàng/ngày
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium text-right" title="SL lần cuối ÷ dùng TB/ngày">
                    Đủ dùng
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium text-right">
                    Dự kiến hết
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium text-right" title="Số ngày khác nhau đã mua món này">
                    Ngày mua/12 tháng
                  </th>
                  {onRemind && (
                    <th scope="col" className="sticky right-0 bg-gray-50 px-3 py-2">
                      <span className="sr-only">Nhắc món</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {row.products.map((p) => {
                  const on = picked.has(p.productId);
                  return (
                    <tr
                      key={p.productId}
                      onClick={onRemind ? () => togglePick(p.productId) : undefined}
                      className={`${onRemind ? "cursor-pointer" : ""} ${on ? "bg-cyan-50/60" : "bg-white hover:bg-gray-50"}`}>
                      {onRemind && (
                        <td className="py-2 pl-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => togglePick(p.productId)}
                            aria-label={`Chọn ${p.name}`}
                            className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-brand"
                          />
                        </td>
                      )}
                      <td className="min-w-[16rem] px-3 py-2">
                        <span className="block text-gray-800">{p.name}</span>
                        <span className="text-xs text-gray-400">{p.code}</span>
                      </td>
                      <td className="px-3 py-2">
                        <RunOutBadge p={p} />
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700">{vnDate(p.lastPurchaseAt)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 whitespace-nowrap">
                        {amount(p.lastQty, p.unit)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 whitespace-nowrap">
                        ~{amount(p.perDay, p.unit)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 whitespace-nowrap">
                        {p.valuePerDay !== null ? (
                          <>
                            ~<Money v={p.valuePerDay} fmt={money} locale="vi-VN" />
                          </>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 whitespace-nowrap">
                        ~{p.coverDays} ngày
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium text-gray-800">
                        {vnDate(p.runOutAt)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700">{p.times}</td>
                      {onRemind && (
                        <td
                          className={`sticky right-0 px-3 py-2 text-right shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] ${
                            on ? "bg-cyan-50" : "bg-white"
                          }`}
                          onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => onRemind([p.productId])}
                            aria-label={`Nhắc riêng ${p.name}`}
                            className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-brand hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Nhắc
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReorderListPanel({
  status,
  salePicId,
  onSalePicChange,
  branchId,
  all,
}: {
  status: ReorderFilter;
  salePicId: number | undefined;
  onSalePicChange: (id: number | undefined) => void;
  branchId: number | undefined;
  all: boolean;
}) {
  const [search, setSearch] = useState("");
  const [customerGroupId, setCustomerGroupId] = useState<number | undefined>();
  const [sort, setSort] = useState<ReorderSort>("late");
  const { data: groups } = useCustomerGroups();
  const { data: sales } = useReorderSales(all);
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(
    () => setPage(1),
    [status, salePicId, branchId, customerGroupId, sort, debounced, pageSize],
  );

  const { data, isLoading, isFetching, error } = useReorderList({
    status,
    salePicId,
    branchId,
    customerGroupId,
    sort: sort === "late" ? undefined : sort,
    search: debounced || undefined,
    page,
    pageSize,
  });
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const canChat = useCan("smax_chat", "send");
  const [marking, setMarking] = useState<number | null>(null);
  // Dòng đang mở rộng; đổi trang / bộ lọc thì thu gọn hết
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  useEffect(
    () => setExpanded(new Set()),
    [status, salePicId, branchId, customerGroupId, sort, debounced, page, pageSize],
  );
  const toggle = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** Mở khung chat đúng khách → AI soạn tin nhắc (`productIds`: chỉ các món Sale chọn). */
  const remind = (row: ReorderRow, productIds?: number[]) => {
    const st = useChatSidebarStore.getState();
    st.selectCustomer(
      { id: row.customerId, code: row.code, name: row.name },
      userId,
    );
    st.setPendingAi({ customerId: row.customerId, mode: "reorder", productIds });
    st.setOpen(true);
  };
  const markDone = async (row: ReorderRow) => {
    setMarking(row.customerId);
    try {
      await customerReorderApi.markReminded(row.customerId, "manual");
      toast.success(`Đã đánh dấu đã nhắc ${row.code ?? row.name}`);
      queryClient.invalidateQueries({ queryKey: ["reorder-list"] });
    } catch (e) {
      toast.error((e as Error).message || "Không đánh dấu được");
    } finally {
      setMarking(null);
    }
  };

  const counts = data?.counts ?? {};
  const actionable = status === "due" || status === "all";
  const colCount = all ? 7 : 6;

  return (
    <div className="flex-1 min-w-0 my-4 mr-4 flex flex-col rounded-xl border bg-white shadow-xl overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2.5">
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-gray-800">
            Nhắc khách đặt hàng
          </h1>
          <p className="text-xs text-gray-500">
            {data
              ? `Danh sách sáng ${vnDate(data.date)}`
              : "Đang lập danh sách…"}
            {data && (
              <>
                {" · "}
                <span className="tabular-nums">
                  {counts.due ?? 0} cần nhắc · {counts.reminded ?? 0} đã nhắc ·{" "}
                  {counts.open_order ?? 0} có đơn mở
                  {all && counts.control !== undefined
                    ? ` · ${counts.control} đối chứng`
                    : ""}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="whitespace-nowrap text-xs text-gray-500" id="reorder-sort-label">
              Sắp xếp
            </span>
            <div className="w-56" aria-labelledby="reorder-sort-label">
              <FilterSearchableSelect
                options={SORT_OPTIONS}
                value={sort}
                onChange={(v) => setSort((v || "late") as ReorderSort)}
                searchable={false}
                allowDeselect={false}
                showClearOption={false}
              />
            </div>
          </div>
          <div className="w-48" title="Nhóm khách hàng">
            <span className="sr-only">Nhóm khách hàng</span>
            <FilterSearchableSelect
              options={(groups?.data ?? []).map((g) => ({
                value: String(g.id),
                label: g.name,
              }))}
              value={
                customerGroupId === undefined ? "" : String(customerGroupId)
              }
              onChange={(v) =>
                setCustomerGroupId(v === "" ? undefined : Number(v))
              }
              placeholder="Nhóm khách hàng"
              searchPlaceholder="Tìm nhóm..."
            />
          </div>
          {all && (
            <div className="w-48" title="Sale phụ trách">
              <span className="sr-only">Sale phụ trách</span>
              <FilterSearchableSelect
                options={(sales ?? []).map((s) => ({
                  value: String(s.id),
                  label: `${s.name} (${s.customers})`,
                }))}
                value={salePicId === undefined ? "" : String(salePicId)}
                onChange={(v) =>
                  onSalePicChange(v === "" ? undefined : Number(v))
                }
                placeholder="Sale phụ trách"
                searchPlaceholder="Tìm Sale..."
              />
            </div>
          )}
          <label className="relative w-64 max-w-full">
            <span className="sr-only">Tìm khách</span>
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              aria-hidden
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã, tên, SĐT khách"
              className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </label>
        </div>
      </div>

      <div className="flex-1 overflow-auto" style={{ containerType: "inline-size" }}>
        {error ? (
          <div className="p-8 text-center text-sm text-red-600">
            {(error as Error).message}
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin text-brand" /> Đang tải…
          </div>
        ) : !data?.rows.length ? (
          <div className="p-10 text-center text-sm text-gray-500">
            {status === "due"
              ? "Không có khách nào cần nhắc hôm nay."
              : "Không có khách nào."}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50 text-xs text-gray-500 whitespace-nowrap shadow-[inset_0_-1px_0_rgb(229_231_235)]">
              <tr className="text-left">
                <th scope="col" className="w-10 py-2 pl-3">
                  <span className="sr-only">Mở rộng</span>
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Khách hàng
                </th>
                {all && (
                  <th scope="col" className="px-3 py-2 font-medium">
                    Sale phụ trách
                  </th>
                )}
                <th scope="col" className="px-3 py-2 font-medium">
                  Sản phẩm cần nhắc
                </th>
                <th scope="col" className="px-3 py-2 font-medium" title="Lần mua gần nhất của khách (món bất kỳ)">
                  Mua gần nhất
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Lần nhắc gần nhất
                </th>
                <th scope="col" className="sticky right-0 bg-gray-50 px-4 py-2 font-medium text-right">
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => {
                const open = expanded.has(r.customerId);
                const detailId = `reorder-detail-${r.customerId}`;
                return (
                  <Fragment key={r.customerId}>
                    <tr
                      onClick={() => toggle(r.customerId)}
                      className={`group cursor-pointer border-t border-gray-100 align-top transition-colors ${
                        open ? "bg-cyan-50" : "bg-white hover:bg-gray-50"
                      }`}>
                      <td className="py-2.5 pl-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle(r.customerId);
                          }}
                          aria-expanded={open}
                          aria-controls={detailId}
                          aria-label={`${open ? "Thu gọn" : "Xem chi tiết"} ${r.code ?? r.name}`}
                          className="grid h-7 w-7 place-items-center rounded-md text-gray-400 hover:bg-cyan-100 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                          <ChevronRight
                            className={`h-4 w-4 transition-transform motion-reduce:transition-none ${
                              open ? "rotate-90 text-brand" : ""
                            }`}
                            aria-hidden
                          />
                        </button>
                      </td>
                      <td className="min-w-[12rem] max-w-[18rem] px-3 py-2.5">
                        <span onClick={(e) => e.stopPropagation()}>
                          <CodeLink entity="customer" code={r.code} />
                        </span>
                        <p className="break-words font-medium leading-snug text-gray-800">{r.name}</p>
                        {r.branchName && <p className="mt-0.5 text-xs text-gray-400">{r.branchName}</p>}
                      </td>
                      {all && (
                        <td className="min-w-[7rem] px-3 py-2.5 text-gray-700">
                          {r.salePicName ?? <span className="text-gray-400">Chưa có</span>}
                        </td>
                      )}
                      <td className="min-w-[14rem] max-w-[20rem] px-3 py-2.5">
                        <ProductsSummary
                          products={r.products}
                          detailId={detailId}
                          expanded={open}
                          onToggle={() => toggle(r.customerId)}
                        />
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap tabular-nums text-gray-700">
                        {vnDate(r.lastPurchaseAt)}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-gray-600 whitespace-nowrap">
                        {r.status === "skip_open_order" ? (
                          <span className="text-amber-700">{r.openOrderCount} đơn đang mở</span>
                        ) : r.lastReminder ? (
                          <>
                            {vnDateTime(r.lastReminder.sentAt)}
                            <span className="block text-gray-400">
                              {r.lastReminder.userName ?? ""} ·{" "}
                              {CHANNEL_LABEL[r.lastReminder.channel] ?? r.lastReminder.channel}
                            </span>
                          </>
                        ) : (
                          <span className="text-gray-400">Chưa nhắc</span>
                        )}
                      </td>
                      {/* Cột thao tác ghim bên phải khi bảng rộng hơn khung (đóng/mở khung chat) */}
                      <td
                        className={`sticky right-0 px-4 py-2.5 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] transition-colors ${
                          open ? "bg-cyan-50" : "bg-white group-hover:bg-gray-50"
                        }`}
                        onClick={(e) => e.stopPropagation()}>
                        {actionable && r.status === "due" && (
                          <div className="flex justify-end gap-1.5">
                            {canChat && (
                              <button
                                type="button"
                                onClick={() => remind(r)}
                                className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg bg-brand px-2.5 text-xs font-medium text-white hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                                <Sparkles className="h-3.5 w-3.5" aria-hidden /> Nhắc
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => markDone(r)}
                              disabled={marking === r.customerId}
                              title="Đã nhắc ngoài hệ thống (gọi điện, gặp trực tiếp…)"
                              className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700 hover:border-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50">
                              {marking === r.customerId ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                              ) : (
                                <Check className="h-3.5 w-3.5" aria-hidden />
                              )}
                              Đã nhắc
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                    {open && (
                      <tr id={detailId} className="bg-cyan-50">
                        <td colSpan={colCount} className="border-l-2 border-brand p-0">
                          <RowDetail
                            row={r}
                            onRemind={
                              canChat && actionable && r.status === "due"
                                ? (productIds) => remind(r, productIds)
                                : undefined
                            }
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {!!data?.total && (
        <TablePagination
          page={page}
          total={data.total}
          limit={pageSize}
          onPageChange={setPage}
          onLimitChange={setPageSize}
          unit="khách"
          loading={isFetching}
        />
      )}
    </div>
  );
}
