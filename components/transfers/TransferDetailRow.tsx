"use client";

import { useState, useRef, useLayoutEffect } from "react";
import { useTransfer } from "@/lib/hooks/useTransfers";
import {
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  MinusCircle,
  Pencil,
  Printer,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import Swal from "sweetalert2";
import type { Transfer } from "@/lib/api/transfers";
import { useCan } from "@/lib/hooks/useCan";
import { CodeLink } from "../shared/CodeLink";
import { ConditionSplitBadges } from "@/components/pos/ConditionSplitBadges";
import { printEntity } from "@/lib/utils/print";
import { toast } from "sonner";
import {
  useCreateTransferVoucher,
  useDeleteTransferVoucher,
} from "@/lib/hooks/useMisa";

interface TransferDetailRowProps {
  transferId: number;
  colSpan: number;
  onEdit: (transfer: Transfer) => void;
  onCopy: (transfer: Transfer) => void;
}

const STATUS_COLOR: Record<number, string> = {
  1: "bg-gray-100 text-gray-700",
  2: "bg-blue-100 text-blue-700",
  3: "bg-green-100 text-green-700",
  4: "bg-red-100 text-red-700",
};

const STATUS_TEXT: Record<number, string> = {
  1: "Phiếu tạm",
  2: "Đang chuyển",
  3: "Đã nhận",
  4: "Đã hủy",
};

// Trạng thái đẩy Misa (chứng từ Chuyển kho 2030) — cùng màu với hóa đơn VAT.
const MISA_STATUS_META: Record<
  NonNullable<Transfer["misaSyncStatus"]>,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  SYNCED: {
    label: "Misa đã xác nhận",
    className: "bg-green-100 text-green-700",
    Icon: CheckCircle2,
  },
  PENDING: {
    label: "Đã gửi, chờ Misa",
    className: "bg-yellow-100 text-yellow-700",
    Icon: Clock,
  },
  FAILED: {
    label: "Lỗi",
    className: "bg-red-100 text-red-700",
    Icon: XCircle,
  },
  SKIP: {
    label: "Chưa đẩy",
    className: "bg-gray-100 text-gray-600",
    Icon: MinusCircle,
  },
};

const formatDateTime = (date?: string) =>
  date ? new Date(date).toLocaleString("vi-VN") : "-";

const formatMoney = (amount: number) =>
  Number(amount).toLocaleString("vi-VN") + " đ";

export function TransferDetailRow({
  transferId,
  colSpan,
  onEdit,
  onCopy,
}: TransferDetailRowProps) {
  const { data: transfer, isLoading } = useTransfer(transferId);
  const canUpdate = useCan("transfers", "update");
  const canCreate = useCan("transfers", "create");
  const canPrint = useCan("transfers", "print");
  const canViewPrice = useCan("transfers", "view_cost_price");
  const canPushMisa = useCan("transfers", "push_misa");
  const createTransferVoucher = useCreateTransferVoucher();
  const deleteTransferVoucher = useDeleteTransferVoucher();
  const wrapperRef = useRef<HTMLDivElement>(null);

  const handlePrint = async () => {
    if (!transfer) return;
    try {
      await printEntity("transfer", transfer.id);
    } catch (e: any) {
      toast.error(e?.message || "In thất bại");
    }
  };

  const handlePushMisa = async () => {
    if (!transfer) return;
    const force =
      transfer.misaSyncStatus === "PENDING" ||
      transfer.misaSyncStatus === "SYNCED";
    const result = await Swal.fire({
      title: force
        ? "Đẩy lại phiếu chuyển lên Misa?"
        : "Đẩy phiếu chuyển lên Misa?",
      text: force
        ? `Phiếu ${transfer.code} đã đẩy trước đó. Đẩy lại sẽ ghi đè chứng từ chuyển kho trên Misa với cùng mã chứng từ.`
        : `Tạo chứng từ Xuất kho kiêm vận chuyển nội bộ trên Misa cho phiếu ${transfer.code}.`,
      icon: force ? "warning" : "question",
      showCancelButton: true,
      confirmButtonText: force ? "Đẩy lại Misa" : "Đẩy Misa",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      createTransferVoucher.mutate({ transferCode: transfer.code, force });
    }
  };

  const handleDeleteMisa = async () => {
    if (!transfer) return;
    const result = await Swal.fire({
      title: "Xóa chứng từ Misa?",
      text: `Xóa đề nghị sinh chứng từ chuyển kho Misa của phiếu ${transfer.code}. Phiếu sẽ về trạng thái "Chưa đẩy".`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Xóa chứng từ",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#dc2626",
    });
    if (result.isConfirmed) {
      deleteTransferVoucher.mutate(transfer.code);
    }
  };

  // ─── Sticky width — giống OrderDetailRow ────────────────────────────────
  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    let scrollEl: HTMLElement | null = el.parentElement;
    while (scrollEl) {
      const ox = getComputedStyle(scrollEl).overflowX;
      if (ox === "auto" || ox === "scroll") break;
      scrollEl = scrollEl.parentElement;
    }
    if (!scrollEl) return;
    const update = () => {
      const next = `${scrollEl!.clientWidth}px`;
      if (el.style.width !== next) el.style.width = next;
    };
    update();
    let rafId = 0;
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [transfer]);

  // ─── Loading ─────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <tr>
        <td
          colSpan={colSpan}
          className="border-b-2 border-l-2 border-r-2 border-brand bg-gray-50 px-6 py-8">
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-brand" />
            <span className="text-gray-600 text-sm">Đang tải...</span>
          </div>
        </td>
      </tr>
    );
  }

  if (!transfer) return null;

  // ─── Logic ───────────────────────────────────────────────────────────────
  // Cho phép chỉnh sửa khi chưa hoàn thành (status 3) và chưa hủy (status 4)
  const canEdit = canUpdate && transfer.status !== 3 && transfer.status !== 4;
  const misaMeta = MISA_STATUS_META[transfer.misaSyncStatus ?? "SKIP"];
  const MisaIcon = misaMeta.Icon;
  // Đẩy Misa từ lúc hàng rời kho xuất: Đang chuyển / Đã nhận.
  const misaPushable = transfer.status === 2 || transfer.status === 3;
  const misaPushed =
    transfer.misaSyncStatus === "PENDING" ||
    transfer.misaSyncStatus === "SYNCED";

  return (
    <tr>
      <td
        colSpan={colSpan}
        className="border-b-2 border-l-2 border-r-2 border-brand bg-gray-50 p-0">
        <div
          ref={wrapperRef}
          className="sticky left-0 bg-gray-50"
          style={{ width: 0 }}>
          <div className="bg-white border border-gray-200 overflow-hidden">
            <div className="p-4">
              {/* ── Header ── */}
              <div className="border-b border-gray-200 pb-3 mb-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-gray-900">
                      <CodeLink
                        entity="transfer"
                        code={transfer.code}
                        className="text-lg font-bold text-brand hover:underline"
                      />
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[transfer.status] || "bg-gray-100 text-gray-700"}`}>
                      {STATUS_TEXT[transfer.status] || "-"}
                    </span>
                  </div>

                  {/* Nút chỉnh sửa & sao chép */}
                  <div className="flex items-center gap-2">
                    {/* Xóa chứng từ: cả phiếu đã hủy, để dọn chứng từ còn trên Misa */}
                    {canPushMisa && transfer.misaOrgRefId && (
                      <button
                        onClick={handleDeleteMisa}
                        disabled={deleteTransferVoucher.isPending}
                        title="Xóa đề nghị sinh chứng từ chuyển kho trên Misa"
                        className="px-3 py-1.5 text-sm font-medium text-red-700 bg-white border border-gray-300 rounded-full hover:bg-red-50 transition-colors flex items-center gap-1.5 disabled:opacity-50">
                        {deleteTransferVoucher.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        Xóa chứng từ Misa
                      </button>
                    )}
                    {canPushMisa && misaPushable && (
                      <button
                        onClick={handlePushMisa}
                        disabled={createTransferVoucher.isPending}
                        title="Đẩy chứng từ chuyển kho lên Misa"
                        className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5 disabled:opacity-50">
                        {createTransferVoucher.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        {misaPushed ? "Đẩy lại Misa" : "Đẩy Misa"}
                      </button>
                    )}
                    {canPrint && (
                      <button
                        onClick={handlePrint}
                        title="In phiếu chuyển hàng"
                        className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5">
                        <Printer className="w-3.5 h-3.5" />
                        In
                      </button>
                    )}
                    {canCreate && (
                      <button
                        onClick={() => onCopy(transfer)}
                        title="Sao chép phiếu chuyển hàng"
                        className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5">
                        <Copy className="w-3.5 h-3.5" />
                        Sao chép
                      </button>
                    )}
                    {canEdit && (
                      <button
                        onClick={() => onEdit(transfer)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium transition-colors">
                        <Pencil className="w-3.5 h-3.5" />
                        Chỉnh sửa
                      </button>
                    )}
                  </div>
                </div>

                {/* Chi nhánh chuyển / nhận */}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="font-medium text-gray-800">
                    {transfer.fromBranchName}
                  </span>
                  <span className="text-gray-400">→</span>
                  <span className="font-medium text-gray-800">
                    {transfer.toBranchName}
                  </span>
                </div>
              </div>

              {/* ── Info Grid ── */}
              <div className="grid grid-cols-3 gap-x-8 mb-4">
                <div className="flex flex-col gap-1 mb-3 border-b pb-2">
                  <label className="text-xs text-gray-500">Người tạo</label>
                  <span className="text-sm text-gray-900">
                    {transfer.createdByName || "-"}
                  </span>
                </div>

                <div className="flex flex-col gap-1 mb-3 border-b pb-2">
                  <label className="text-xs text-gray-500">Ngày chuyển</label>
                  <span className="text-sm text-gray-900">
                    {formatDateTime(transfer.transferredDate)}
                  </span>
                </div>

                <div className="flex flex-col gap-1 mb-3 border-b pb-2">
                  <label className="text-xs text-gray-500">Ngày nhận</label>
                  <span className="text-sm text-gray-900">
                    {formatDateTime(transfer.receivedDate)}
                  </span>
                </div>

                <div className="flex flex-col gap-1 mb-3 border-b pb-2">
                  <label className="text-xs text-gray-500">Thời gian tạo</label>
                  <span className="text-sm text-gray-900">
                    {formatDateTime(transfer.createdAt)}
                  </span>
                </div>

                {misaPushable && (
                  <div className="flex flex-col gap-1 mb-3 border-b pb-2">
                    <label className="text-xs text-gray-500">Misa</label>
                    <span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${misaMeta.className}`}>
                        <MisaIcon className="w-3 h-3" />
                        {misaMeta.label}
                      </span>
                      {transfer.misaSyncedAt && (
                        <span className="ml-2 text-xs text-gray-500">
                          {formatDateTime(transfer.misaSyncedAt)}
                        </span>
                      )}
                    </span>
                  </div>
                )}

                {canViewPrice && (
                  <>
                    <div className="flex flex-col gap-1 mb-3 border-b pb-2">
                      <label className="text-xs text-gray-500">
                        Giá trị chuyển
                      </label>
                      <span className="text-sm font-medium text-gray-900">
                        {formatMoney(transfer.totalTransfer || 0)}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1 mb-3 border-b pb-2">
                      <label className="text-xs text-gray-500">
                        Giá trị nhận
                      </label>
                      <span className="text-sm font-medium text-gray-900">
                        {formatMoney(transfer.totalReceive || 0)}
                      </span>
                    </div>
                  </>
                )}

                {transfer.misaSyncStatus === "FAILED" &&
                  transfer.misaErrorMessage && (
                    <div className="flex flex-col gap-1 mb-3 border-b pb-2 col-span-3">
                      <label className="text-xs text-gray-500">Lỗi Misa</label>
                      <span className="text-sm text-red-700">
                        {transfer.misaErrorMessage}
                      </span>
                    </div>
                  )}

                {transfer.noteBySource && (
                  <div className="flex flex-col gap-1 mb-3 border-b pb-2 col-span-3">
                    <label className="text-xs text-gray-500">
                      Ghi chú bên chuyển
                    </label>
                    <span className="text-sm text-gray-900">
                      {transfer.noteBySource}
                    </span>
                  </div>
                )}

                {transfer.noteByDestination && (
                  <div className="flex flex-col gap-1 mb-3 border-b pb-2 col-span-3">
                    <label className="text-xs text-gray-500">
                      Ghi chú bên nhận
                    </label>
                    <span className="text-sm text-gray-900">
                      {transfer.noteByDestination}
                    </span>
                  </div>
                )}
              </div>

              {/* ── Chi tiết sản phẩm ── */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                        Mã hàng
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                        Tên hàng
                      </th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase tracking-wide">
                        SL chuyển
                      </th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase tracking-wide">
                        SL nhận
                      </th>
                      {canViewPrice && (
                        <>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase tracking-wide">
                            Đơn giá
                          </th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase tracking-wide">
                            Thành tiền
                          </th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {transfer.details?.length ? (
                      transfer.details.map((detail, idx) => (
                        <tr key={idx} className="hover:bg-gray-50">
                          <td className="px-3 py-2 text-sm text-gray-700 whitespace-nowrap">
                            {detail.productCode ? (
                              <CodeLink
                                entity="product"
                                code={detail.productCode}
                              />
                            ) : (
                              "-"
                            )}
                          </td>
                          <td className="px-3 py-2 text-sm text-gray-900">
                            {detail.productName}
                            <ConditionSplitBadges
                              split={{
                                damaged: detail.damagedQuantity,
                                promo: detail.promoQuantity,
                                nearExpiry: detail.nearExpiryQuantity,
                              }}
                              received={
                                transfer.status === 3
                                  ? {
                                      damaged: detail.damagedReceived,
                                      promo: detail.promoReceived,
                                      nearExpiry: detail.nearExpiryReceived,
                                    }
                                  : undefined
                              }
                              soldExpiryDate={detail.soldExpiryDate}
                            />
                          </td>
                          <td className="px-3 py-2 text-sm text-right text-gray-900">
                            {Number(detail.sendQuantity).toLocaleString()}
                          </td>
                          <td className="px-3 py-2 text-sm text-right text-gray-900">
                            {transfer.status === 3
                              ? Number(detail.receivedQuantity).toLocaleString()
                              : 0}
                          </td>
                          {canViewPrice && (
                            <>
                              <td className="px-3 py-2 text-sm text-right text-gray-900">
                                {formatMoney(detail.sendPrice)}
                              </td>
                              <td className="px-3 py-2 text-sm text-right font-medium text-gray-900">
                                {formatMoney(
                                  Number(detail.sendQuantity) *
                                    Number(detail.sendPrice)
                                )}
                              </td>
                            </>
                          )}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={canViewPrice ? 6 : 4}
                          className="px-3 py-6 text-center text-gray-400 text-sm">
                          Không có sản phẩm
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {/* Footer tổng */}
                  {transfer.details?.length > 0 && (
                    <tfoot>
                      <tr className="bg-gray-50 border-t border-gray-200">
                        <td
                          colSpan={4}
                          className="px-3 py-2 text-sm font-semibold text-gray-700">
                          Tổng ({transfer.details.length} mặt hàng)
                        </td>
                        {canViewPrice && (
                          <>
                            <td className="px-3 py-2" />
                            <td className="px-3 py-2 text-sm font-semibold text-right text-gray-900">
                              {formatMoney(transfer.totalTransfer || 0)}
                            </td>
                          </>
                        )}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}
