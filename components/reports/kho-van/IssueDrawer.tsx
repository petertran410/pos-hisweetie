"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { CodeLink } from "@/components/shared/CodeLink";
import { TablePagination } from "@/components/shared/TablePagination";
import { useEscapeClose } from "@/lib/hooks/useEscapeClose";
import { useKhoVanIssues } from "@/lib/hooks/useKhoVan";
import type { IssueType, KhoVanQuery, SlipKind } from "@/lib/api/khoVan";
import { MODE_LABEL, fmtDateTime, fmtInt } from "./ui";

export const ISSUE_TITLE: Record<IssueType, string> = {
  on_truck: "Đã lên xe, quá 24 giờ chưa có phiếu giao",
  package_mismatch: "Số kiện loading khác phiếu giao",
  direct_no_loading: "Giao tận nơi nhưng không có loading",
  loading_before_dong: "Loading lập trước phiếu đóng",
  amended: "Hoá đơn sửa (HDxxx.01)",
  no_dong: "Hoá đơn chưa được kiểm (không có phiếu đóng)",
};

/** Danh sách hoá đơn của một mục "Cần xử lý" — khung trượt bên phải. */
export function IssueDrawer({
  type,
  query,
  onClose,
}: {
  type: IssueType | null;
  query: KhoVanQuery & { slipKind?: SlipKind };
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEscapeClose(onClose, !!type);
  // Mỗi loại "Cần xử lý" dựng lại khung (key ở trang cha) → trang về 1; mở thì đưa focus vào nút Đóng
  useEffect(() => {
    if (type) closeRef.current?.focus();
  }, [type]);
  const { data, isLoading, isFetching, error } = useKhoVanIssues(
    { ...query, type: type ?? "on_truck", page, pageSize },
    !!type,
  );
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Đóng danh sách" onClick={onClose} className="absolute inset-0 bg-black/30" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="kv-issue-title"
        className="relative flex h-full w-full max-w-5xl flex-col bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b px-4 py-3">
          <div className="min-w-0">
            <h2 id="kv-issue-title" className="text-base font-semibold text-gray-800">
              {ISSUE_TITLE[type]}
            </h2>
            <p className="text-xs text-gray-500">
              {data ? `${fmtInt(data.total)} hoá đơn` : "Đang tải…"} · thời gian tính từ lúc tạo hoá đơn (hoá đơn sửa: từ
              hoá đơn gốc)
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-auto">
          {error ? (
            <p className="p-8 text-center text-sm text-red-600">{(error as Error).message}</p>
          ) : isLoading ? (
            <p className="p-8 text-center text-sm text-gray-500">Đang tải…</p>
          ) : !data?.rows.length ? (
            <p className="p-8 text-center text-sm text-gray-500">Không có hoá đơn nào.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 text-xs text-gray-500">
                <tr className="text-left">
                  <th scope="col" className="px-3 py-2 font-medium">Hoá đơn</th>
                  <th scope="col" className="px-3 py-2 font-medium">Khách hàng</th>
                  <th scope="col" className="px-3 py-2 font-medium">Kênh</th>
                  <th scope="col" className="px-3 py-2 font-medium">Bắt đầu</th>
                  <th scope="col" className="px-3 py-2 font-medium">Phiếu đóng</th>
                  <th scope="col" className="px-3 py-2 font-medium">Loading</th>
                  <th scope="col" className="px-3 py-2 font-medium">Phiếu giao</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.invoiceId} className="border-t border-gray-100 align-top">
                    <td className="px-3 py-2">
                      <CodeLink entity="invoice" code={r.code} />
                      <span className="block text-xs text-gray-500">{r.branch}</span>
                      {r.amended && <span className="block text-xs text-brand-deep">Hoá đơn sửa</span>}
                    </td>
                    <td className="px-3 py-2">
                      <CodeLink entity="customer" code={r.customerCode} />
                      <span className="block max-w-[16rem] break-words text-gray-700">{r.customerName ?? "—"}</span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-gray-700">{MODE_LABEL[r.mode ?? "none"]}</td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums text-gray-700">{fmtDateTime(r.startedAt)}</td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums text-gray-700">{fmtDateTime(r.dongAt)}</td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums text-gray-700">
                      {fmtDateTime(r.loadingAt)}
                      {r.loadingCode && (
                        <span className="block text-xs text-gray-500">
                          {r.loadingCode}
                          {r.loadingPackages !== null && ` · ${r.loadingPackages} kiện`}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums text-gray-700">
                      {fmtDateTime(r.deliveryAt)}
                      {r.slipCode && (
                        <span className="block text-xs text-gray-500">
                          <CodeLink entity="packing-slip" code={r.slipCode} />
                          {r.slipPackages !== null && ` · ${r.slipPackages} kiện`}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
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
            onLimitChange={(l) => {
              setPageSize(l);
              setPage(1);
            }}
            unit="hoá đơn"
            loading={isFetching}
          />
        )}
      </section>
    </div>
  );
}
