"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import Swal from "sweetalert2";
import {
  useCreateMisaAccountObject,
  useMisaAccountObjects,
  useSetCustomerAccountObject,
} from "@/lib/hooks/useMisaReceipt";
import type { ReceiptCustomer } from "@/lib/api/misa-receipt";
import { escapeHtml } from "@/lib/utils/html-safety";

/** Chọn đối tượng MISA cho 1 khách POS (lưu cho mọi chứng từ của khách). */
export function MisaAccountObjectPicker({
  customer,
  onClose,
}: {
  customer: ReceiptCustomer;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState(search);
  const [selectedId, setSelectedId] = useState<string | null>(
    customer.misa?.matchedBy === "saved" ? customer.misa.accountObjectId : null
  );

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data: objects = [], isFetching } = useMisaAccountObjects(debounced);
  const setObject = useSetCustomerAccountObject();
  const createObject = useCreateMisaAccountObject();

  const isSaved = customer.misa?.matchedBy === "saved";
  const canCreate = customer.hasTaxCode && !customer.misa;

  const save = () => {
    if (!selectedId) return;
    setObject.mutate(
      { customerId: customer.id, accountObjectId: selectedId },
      { onSuccess: onClose }
    );
  };

  const unlink = () =>
    setObject.mutate(
      { customerId: customer.id, accountObjectId: null },
      { onSuccess: onClose }
    );

  const create = async () => {
    const result = await Swal.fire({
      title: "Tạo đối tượng trên MISA?",
      html: `Tạo khách <b>${escapeHtml(customer.name)}</b> trên MISA theo MST của khách.<br/><br/><span style="color:#b45309">Tính năng đang thử: chỉ thử 1–2 khách và kiểm tra trên AMIS trước khi làm hàng loạt.</span>`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Tạo trên MISA",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (!result.isConfirmed) return;
    createObject.mutate(customer.id, {
      onSuccess: (res) => {
        if (res.success) onClose();
      },
    });
  };

  const busy = setObject.isPending || createObject.isPending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b">
          <h3 className="text-base font-semibold text-gray-900 min-w-0 truncate">
            Chọn khách MISA · {customer.name}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-gray-100 text-gray-500"
            aria-label="Đóng">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 space-y-3 flex-1 min-h-0 flex flex-col">
          <p className="text-xs text-gray-500">
            Không bắt buộc. Chọn xong sẽ lưu cho mọi chứng từ của khách này;
            chứng từ đã đẩy sẽ hiện &quot;Đã thay đổi sau khi đẩy&quot; để đẩy
            lại.
          </p>
          {customer.misa && (
            <p className="text-xs text-gray-600">
              Đang dùng: {customer.misa.accountObjectCode} ·{" "}
              {customer.misa.accountObjectName}
              {isSaved ? " (đã lưu)" : " (tự khớp)"}
            </p>
          )}
          <label className="flex items-center gap-2 border rounded-lg px-3 h-9 focus-within:ring-2 focus-within:ring-brand">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              type="search"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo mã, tên, MST"
              aria-label="Tìm đối tượng MISA"
              className="flex-1 min-w-0 text-sm outline-none"
            />
            {isFetching && (
              <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
            )}
          </label>

          <div className="flex-1 min-h-[120px] overflow-auto space-y-1">
            {objects.length === 0 && !isFetching ? (
              <div className="text-sm text-gray-400 py-6 text-center">
                Không tìm thấy đối tượng MISA
              </div>
            ) : (
              objects.map((o) => (
                <button
                  key={o.accountObjectId}
                  type="button"
                  onClick={() => setSelectedId(o.accountObjectId)}
                  className={`w-full text-left px-3 py-2 rounded-lg flex flex-col gap-0.5 border ${
                    selectedId === o.accountObjectId
                      ? "border-brand bg-brand-soft"
                      : "border-transparent hover:bg-gray-50"
                  }`}>
                  <span className="text-sm font-medium text-gray-900">
                    {o.accountObjectCode} · {o.accountObjectName}
                  </span>
                  <span className="text-xs text-gray-500">
                    {o.companyTaxCode ? `MST ${o.companyTaxCode}` : "Không MST"}
                    {o.address ? ` · ${o.address}` : ""}
                  </span>
                </button>
              ))
            )}
          </div>

          <p className="text-xs text-gray-500 border-t pt-2">
            Không thấy? &quot;Tạo trên MISA&quot; chỉ dùng được khi khách có MST
            và chưa có khách MISA.
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-2 px-5 py-3 border-t">
          <button
            onClick={create}
            disabled={!canCreate || busy}
            title={
              canCreate
                ? "Tạo đối tượng MISA từ MST của khách"
                : "Chỉ dùng khi khách có MST và chưa có khách MISA"
            }
            className="px-4 py-1.5 border rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed">
            Tạo trên MISA
          </button>
          {isSaved && (
            <button
              onClick={unlink}
              disabled={busy}
              className="px-4 py-1.5 border border-red-200 rounded-lg text-sm text-red-600 hover:bg-red-50 disabled:opacity-50">
              Bỏ gắn
            </button>
          )}
          <button
            onClick={onClose}
            className="px-4 py-1.5 border rounded-lg text-sm text-gray-600 hover:bg-gray-50">
            Huỷ
          </button>
          <button
            onClick={save}
            disabled={!selectedId || busy}
            className="px-4 py-1.5 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark flex items-center gap-1.5 disabled:opacity-50">
            {setObject.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Lưu cho khách
          </button>
        </div>
      </div>
    </div>
  );
}
