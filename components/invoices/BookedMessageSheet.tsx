"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Clock, Loader2, Pencil, Undo2 } from "lucide-react";
import { toast } from "sonner";
import type { ActiveDeliveryBooking } from "@/lib/api/invoices";
import { smaxChatApi, type DeliveryBookingHistoryItem } from "@/lib/api/smaxChat";
import { confirmAction } from "@/lib/chat/confirm";
import { useEscapeClose } from "@/lib/hooks/useEscapeClose";
import { timeDayMonth } from "./DeliveryBookingModal";

const RECALL_WINDOW_MS = 24 * 60 * 60_000;

// "23 giờ 10 phút" còn lại để sửa / thu hồi (Zalo chỉ cho thu hồi trong 24 giờ)
const timeLeft = (sentAt: string) => {
  const ms = new Date(sentAt).getTime() + RECALL_WINDOW_MS - Date.now();
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h ? `${h} giờ ${m} phút` : `${m} phút`;
};


/**
 * Tin đặt xe đã gửi của 1 hóa đơn / phiếu ký gửi "Đã đặt xe giao hàng" (mobile): xem nội dung, thu hồi
 * (bỏ trạng thái đã đặt xe) hoặc sửa (= thu hồi + gửi tin mới, mở màn soạn).
 */
export function BookedMessageSheet({
  docRef,
  code,
  booking,
  onClose,
  onEdit,
  onRecalled,
}: {
  /** Hóa đơn hoặc phiếu ký gửi của tin. */
  docRef: { invoiceId: number } | { consignmentId: number };
  code: string;
  booking: ActiveDeliveryBooking;
  onClose: () => void;
  onEdit: (item: DeliveryBookingHistoryItem) => void;
  onRecalled: () => void;
}) {
  useEscapeClose(onClose);
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const history = useQuery({
    queryKey: ["delivery-booking-history", docRef],
    queryFn: () => smaxChatApi.deliveryBookingHistory(docRef),
  });
  const item = history.data?.find((h) => h.id === booking.logId) ?? null;
  const left = timeLeft(booking.sentAt);
  const canEdit = booking.canEdit && !!left;
  const grouped = (item?.codes.length ?? 0) > 1;

  const recall = useMutation({
    mutationFn: () => {
      setError(null);
      return smaxChatApi.recallDeliveryBooking(booking.logId);
    },
    onSuccess: () => {
      toast.success(`Đã thu hồi tin đặt xe · ${code} về Chưa đặt xe`);
      queryClient.invalidateQueries({ queryKey: ["delivery-booking-candidates"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-booking-history"] });
      onRecalled();
    },
    onError: (e: Error) => {
      const msg = e.message || "Không thu hồi được tin đặt xe";
      setError(msg);
      toast.error(msg, { duration: 10_000 });
    },
  });

  const askRecall = async () => {
    const ok = await confirmAction(
      `Tin sẽ bị thu hồi ở cả 2 phía trong nhóm Zalo đặt xe. ${
        grouped ? `Tin gộp ${item!.codes.join(", ")} — tất cả` : code
      } trở về trạng thái chưa đặt xe.`,
      { title: `Thu hồi tin đặt xe ${code}?`, confirmText: "Thu hồi", danger: true },
    );
    if (ok) recall.mutate();
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/45">
      <button type="button" aria-label="Đóng" onClick={onClose} className="flex-1" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booked-sheet-title"
        className="max-h-[88vh] flex flex-col gap-3 rounded-t-2xl bg-white px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <span className="self-center h-1 w-10 rounded-full bg-gray-300" />
        <div className="flex items-start gap-2.5">
          <div className="min-w-0 flex-1">
            <h2 id="booked-sheet-title" className="text-[17px] font-semibold text-gray-900">
              Tin đặt xe · {code}
            </h2>
            <p className="text-sm text-gray-500">
              Gửi lúc {timeDayMonth(booking.sentAt)} · {booking.userName}
            </p>
          </div>
          <span className="mt-0.5 shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
            Đã đặt xe
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-brand-border bg-cyan-bg px-3 py-2.5 text-sm leading-relaxed">
          {history.isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-brand" />
            </div>
          ) : item ? (
            <pre className="whitespace-pre-wrap break-words font-sans text-gray-800">{item.text}</pre>
          ) : (
            <p className="py-4 text-center text-gray-500">Không tải được nội dung tin</p>
          )}
        </div>
        {grouped && <p className="text-xs text-gray-500">Tin gộp chung: {item!.codes.join(", ")}</p>}

        <p className="flex items-center gap-1.5 text-xs text-gray-500">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          {canEdit
            ? `Còn sửa / thu hồi được trong ${left}`
            : "Đã quá 24 giờ — Zalo không cho thu hồi, không sửa / thu hồi được nữa"}
        </p>

        {error && (
          <div role="alert" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="min-w-0 break-words">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={askRecall}
            disabled={!canEdit || recall.isPending}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white font-semibold text-red-600 disabled:opacity-40">
            {recall.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}
            Thu hồi tin
          </button>
          <button
            type="button"
            onClick={() => item && onEdit(item)}
            disabled={!canEdit || !item || recall.isPending}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-white disabled:opacity-40">
            <Pencil className="h-4 w-4" />
            Sửa tin
          </button>
        </div>
      </div>
    </div>
  );
}
