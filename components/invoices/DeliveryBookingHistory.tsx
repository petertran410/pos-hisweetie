"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Loader2, RotateCcw, Send, Truck, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { smaxChatApi, type DeliveryBookingHistoryItem } from "@/lib/api/smaxChat";
import { confirmAction } from "@/lib/chat/confirm";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

/** Lịch sử tin đặt xe giao hàng đã gửi vào nhóm Zalo của 1 hóa đơn: xem, thu hồi, gửi lại. */
export function DeliveryBookingHistory({ invoiceId }: { invoiceId: number }) {
  const queryClient = useQueryClient();
  const history = useQuery({
    queryKey: ["delivery-booking-history", "invoice", invoiceId],
    queryFn: () => smaxChatApi.deliveryBookingHistory({ invoiceId }),
  });
  const [open, setOpen] = useState<number | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["delivery-booking-history"] });
  const recall = useMutation({
    mutationFn: (item: DeliveryBookingHistoryItem) => smaxChatApi.recallDeliveryBooking(item.id),
    onSuccess: () => {
      toast.success("Đã thu hồi tin đặt xe trong nhóm Zalo");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message || "Không thu hồi được tin đặt xe"),
  });
  const resend = useMutation({
    mutationFn: (item: DeliveryBookingHistoryItem) => smaxChatApi.resendDeliveryBooking(item.id),
    onSuccess: () => {
      toast.success("Đã gửi lại tin đặt xe vào nhóm Zalo");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message || "Không gửi lại được tin đặt xe"),
  });
  const busy = recall.isPending || resend.isPending;

  const groupNote = (item: DeliveryBookingHistoryItem) =>
    item.codes.length > 1 ? ` Tin này gộp chung ${item.codes.join(", ")} — áp dụng cho cả tin.` : "";

  const onRecall = async (item: DeliveryBookingHistoryItem) => {
    const ok = await confirmAction(
      `Thu hồi tin đặt xe gửi lúc ${fmt(item.sentAt)}? Tin sẽ bị thu hồi ở cả 2 phía trong nhóm Zalo đặt xe.${groupNote(item)}`,
      { title: "Thu hồi tin đặt xe", confirmText: "Thu hồi", danger: true }
    );
    if (ok) recall.mutate(item);
  };
  const onResend = async (item: DeliveryBookingHistoryItem) => {
    const ok = await confirmAction(
      `Gửi lại đúng nội dung tin này vào nhóm Zalo đặt xe?${groupNote(item)}`,
      { title: "Gửi lại tin đặt xe", confirmText: "Gửi lại" }
    );
    if (ok) resend.mutate(item);
  };

  return (
    <section>
      <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
        <Truck className="w-4 h-4 text-brand" />
        Tin nhắn đặt xe
        {!!history.data?.length && (
          <span className="rounded-full bg-gray-100 px-2 text-xs font-medium text-gray-600">
            {history.data.length}
          </span>
        )}
      </h4>

      {history.isLoading ? (
        <div className="flex justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin text-brand" />
        </div>
      ) : history.isError ? (
        <p className="py-3 text-sm text-red-600">Không tải được lịch sử tin đặt xe</p>
      ) : !history.data?.length ? (
        <p className="py-3 text-sm text-gray-500">Chưa gửi tin đặt xe nào</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {history.data.map((item) => {
            const recalled = !!item.recalledAt;
            const expanded = open === item.id;
            // Tóm tắt: tên người nhận (dòng ngay sau "NGƯỜI NHẬN…"), mọi người nhận nếu tin gộp
            const lines = item.text.split("\n");
            const firstLine = lines
              .flatMap((l, i) => (l.startsWith("NGƯỜI NHẬN") && lines[i + 1]?.trim() ? [lines[i + 1].trim()] : []))
              .join(" · ");
            return (
              <li key={item.id} className="p-3">
                <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                  <button
                    type="button"
                    onClick={() => setOpen(expanded ? null : item.id)}
                    aria-expanded={expanded}
                    className="flex min-w-0 flex-1 items-start gap-2 text-left">
                    <ChevronDown
                      className={`mt-0.5 h-4 w-4 shrink-0 text-gray-400 transition-transform ${expanded ? "rotate-180" : ""}`}
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900 tabular-nums">{fmt(item.sentAt)}</span>
                        <span className="text-gray-500">· {item.userName}</span>
                        {item.editOf ? (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">
                            Bản sửa
                          </span>
                        ) : item.resendOf ? (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs font-medium text-blue-700">
                            Gửi lại
                          </span>
                        ) : null}
                        {recalled ? (
                          <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700">
                            Đã thu hồi
                          </span>
                        ) : (
                          <span className="rounded bg-green-50 px-1.5 py-0.5 text-xs font-medium text-green-700">
                            Đã gửi
                          </span>
                        )}
                      </span>
                      {item.codes.length > 1 && (
                        <span className="mt-0.5 block text-xs text-gray-500">
                          Gộp chung: {item.codes.join(", ")}
                        </span>
                      )}
                      {!expanded && firstLine && (
                        <span className={`mt-0.5 block truncate text-xs text-gray-500 ${recalled ? "line-through" : ""}`}>
                          {firstLine}
                        </span>
                      )}
                      {recalled && (
                        <span className="mt-0.5 block text-xs text-red-600">
                          Thu hồi lúc {fmt(item.recalledAt!)} · {item.recalledBy}
                        </span>
                      )}
                    </span>
                  </button>
                  <div className="flex shrink-0 gap-2">
                    {item.canRecall && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRecall(item)}
                        className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
                        {recall.isPending && recall.variables?.id === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Undo2 className="h-3.5 w-3.5" />
                        )}
                        Thu hồi
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy || !item.text}
                      onClick={() => onResend(item)}
                      className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                      {resend.isPending && resend.variables?.id === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : recalled ? (
                        <Send className="h-3.5 w-3.5" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      Gửi lại
                    </button>
                  </div>
                </div>
                {expanded && (
                  <pre
                    className={`mt-2 ml-6 whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 font-sans text-sm text-gray-800 ${
                      recalled ? "text-gray-400 line-through" : ""
                    }`}>
                    {item.text}
                  </pre>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
