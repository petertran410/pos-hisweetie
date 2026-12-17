"use client";

import { Fragment, useState } from "react";
import { Pencil, Power, Trash2 } from "lucide-react";
import {
  useDeleteSalesEvent,
  useSalesEventStock,
  useSalesEvents,
  useToggleSalesEvent,
} from "@/lib/hooks/useSalesEvents";
import { formatNumber } from "@/lib/utils";
import type { SalesEvent } from "@/lib/types/sales-event";

const th = "text-left px-4 py-3 font-medium text-gray-700 whitespace-nowrap";

/** Tồn phiếu của 1 sự kiện: nhận / đã bán / đơn đang giữ / còn lại. */
function SalesEventStockRow({ eventId }: { eventId: number }) {
  const { data, isLoading } = useSalesEventStock(eventId);
  if (isLoading)
    return <div className="py-6 text-center text-gray-500">Đang tải...</div>;
  if (!data?.length)
    return (
      <div className="py-6 text-center text-gray-400">
        Không có sản phẩm nào
      </div>
    );
  return (
    <table className="w-full text-sm bg-white border rounded-lg">
      <thead className="bg-gray-50">
        <tr>
          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
            Sản phẩm
          </th>
          {["Nhận", "Đã bán", "Đơn đang giữ", "Còn lại"].map((h) => (
            <th
              key={h}
              className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((r) => (
          <tr key={r.productId} className="border-t">
            <td className="px-3 py-2">
              <span className="text-gray-500">{r.productCode}</span>{" "}
              {r.productName}
            </td>
            <td className="px-3 py-2 text-right">{formatNumber(r.received)}</td>
            <td className="px-3 py-2 text-right">{formatNumber(r.sold)}</td>
            <td className="px-3 py-2 text-right">{formatNumber(r.reserved)}</td>
            <td
              className={`px-3 py-2 text-right font-semibold ${
                r.remaining <= 0 ? "text-red-600" : "text-gray-900"
              }`}>
              {formatNumber(r.remaining)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SalesEventsTable({
  onEdit,
}: {
  onEdit: (event: SalesEvent) => void;
}) {
  const { data: events, isLoading } = useSalesEvents();
  const toggle = useToggleSalesEvent();
  const remove = useDeleteSalesEvent();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  return (
    <div className="bg-white border rounded-lg">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b">
          <tr>
            <th className={th}>Sự kiện</th>
            <th className={th}>Khách hàng</th>
            <th className={th}>Chi nhánh</th>
            <th className={th}>Hàng nguồn</th>
            <th className={th}>TK QR</th>
            <th className={th}>Chứng từ</th>
            <th className={th}>Trạng thái</th>
            <th className="w-32 px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {isLoading && (
            <tr>
              <td colSpan={8} className="text-center py-8 text-gray-500">
                Đang tải...
              </td>
            </tr>
          )}
          {!isLoading && !events?.length && (
            <tr>
              <td colSpan={8} className="text-center py-8 text-gray-500">
                Không có sự kiện nào
              </td>
            </tr>
          )}
          {events?.map((e) => {
            const expanded = expandedId === e.id;
            return (
              <Fragment key={e.id}>
                <tr
                  onClick={() => setExpandedId(expanded ? null : e.id)}
                  className={`border-b last:border-b-0 cursor-pointer ${
                    expanded ? "bg-brand-soft" : "hover:bg-gray-50"
                  }`}>
                  <td className="px-4 py-3 font-medium align-top">
                    {e.name}
                    {e.note && (
                      <div className="text-xs text-gray-500 font-normal">
                        {e.note}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <div className="text-gray-500 text-xs">{e.customer.code}</div>
                    {e.customer.name}
                    {!e.customer.isActive ? (
                      <div className="mt-1">
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">Ngừng hoạt động</span>
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 align-top">
                    {e.branch.name}
                    {!e.branch.isActive ? (
                      <div className="mt-1">
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">Ngừng hoạt động</span>
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 align-top">
                    {e.transfers.map((t) => (
                      <div key={t.id}>
                        {t.code}{" "}
                        <span className="text-xs text-gray-500">
                          từ {t.fromBranchName}
                        </span>
                      </div>
                    ))}
                    {e.invoices.map((inv) => (
                      <div key={inv.id}>
                        {inv.code}{" "}
                        <span className="text-xs text-gray-500">
                          hóa đơn
                          {inv.status === 2 ? " · đã hủy" : ""}
                        </span>
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3 align-top">
                    {e.qrAccount ? (
                      <>
                        <div>
                          {e.qrAccount.bankCode} {e.qrAccount.accountNumber}
                        </div>
                        <div className="text-xs text-gray-500">
                          {e.qrAccount.accountHolder}
                          {e.qrAccount.id === null ? " · nhập tay" : ""}
                        </div>
                      </>
                    ) : (
                      <span className="text-gray-400">Theo TK của sale</span>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top whitespace-nowrap text-gray-600">
                    {e._count.orders} đơn · {e._count.invoices} HĐ
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${
                        e.isActive
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}>
                      {e.isActive ? "Đang bật" : "Đã tắt"}
                    </span>
                  </td>
                  <td
                    className="px-4 py-3 align-top"
                    onClick={(ev) => ev.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => onEdit(e)}
                        title="Sửa"
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-600">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() =>
                          toggle.mutate({ id: e.id, isActive: !e.isActive })
                        }
                        disabled={toggle.isPending}
                        title={e.isActive ? "Tắt sự kiện" : "Bật sự kiện"}
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-600 disabled:opacity-40">
                        <Power className="w-4 h-4" />
                      </button>
                      {e._count.orders + e._count.invoices === 0 &&
                        (confirmDeleteId === e.id ? (
                          <button
                            onClick={() =>
                              remove.mutate(e.id, {
                                onSettled: () => setConfirmDeleteId(null),
                              })
                            }
                            disabled={remove.isPending}
                            className="px-2 py-1 rounded bg-red-600 text-white text-xs font-medium whitespace-nowrap disabled:opacity-40">
                            Xác nhận xóa
                          </button>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(e.id)}
                            title="Xóa"
                            className="p-1.5 rounded hover:bg-red-50 text-red-600">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ))}
                    </div>
                  </td>
                </tr>
                {expanded && (
                  <tr className="border-b bg-brand-soft">
                    <td colSpan={8} className="px-4 pb-4 pt-1">
                      <div className="text-sm font-medium text-gray-700 mb-2">
                        Tồn phiếu sự kiện
                      </div>
                      <SalesEventStockRow eventId={e.id} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
