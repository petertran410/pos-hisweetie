"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { BellRing, X } from "lucide-react";
import { FilterMultiSelect } from "@/components/ui/filters";
import { LoadingButton } from "@/components/ui/LoadingButton";

const MAX_PEOPLE = 10;

export interface ReviewCandidate {
  id: number;
  name: string;
  /** null = tag được. */
  blockedReason: string | null;
}

/**
 * Nhắc người khác xem lại dữ liệu phiếu (Bảng giá SP mới, Thay đổi giá): gửi tin Lark riêng
 * và trả lời trong thread của phiếu ở nhóm Lark. Phiếu không đổi bước.
 */
export function ReviewRequestModal({
  subtitle,
  candidates,
  loadingCandidates,
  loading,
  onClose,
  onSubmit,
}: {
  subtitle: string;
  candidates: ReviewCandidate[];
  loadingCandidates: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (v: { content: string; mentionUserIds: number[] }) => void;
}) {
  const [content, setContent] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  // Người chưa tag được xếp cuối, chỉ hiện khi gõ tìm (kèm lý do)
  const options = useMemo(
    () =>
      [...candidates]
        .sort((a, b) => Number(!!a.blockedReason) - Number(!!b.blockedReason))
        .map((u) => ({
          value: String(u.id),
          label: u.name,
          disabled: !!u.blockedReason,
          hint: u.blockedReason || undefined,
          group: u.blockedReason ? "Chưa tag được" : undefined,
        })),
    [candidates],
  );
  const names = options
    .filter((o) => ids.includes(o.value))
    .map((o) => `@${o.label}`);
  const close = () => {
    if (!loading) onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={close}>
      <div
        className="bg-white rounded-lg w-full max-w-lg max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <BellRing className="w-5 h-5 text-brand" />
              Nhắc xem lại
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
          </div>
          <button
            onClick={close}
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Người xem lại <span className="text-red-500">*</span>
            </label>
            <FilterMultiSelect
              options={options}
              values={ids}
              onChange={(v) => setIds(v.slice(0, MAX_PEOPLE))}
              placeholder={
                loadingCandidates ? "Đang tải..." : "Chọn người xem lại"
              }
              searchPlaceholder="Tìm người..."
              multiLabel={(n) => `Đã chọn ${n} người`}
              panelWidth={320}
              hideDisabledUntilSearch
            />
            {names.length > 0 && (
              <p className="mt-1.5 text-xs text-gray-600">{names.join(", ")}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nội dung cần xem lại <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={4}
              maxLength={2000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Ví dụ: Kiểm tra lại giá hàng, tỉ giá chưa đúng"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <p className="text-xs text-gray-500">
            Mỗi người nhận 1 tin Lark riêng và được tag trong thread của phiếu ở
            nhóm Lark. Phiếu vẫn ở bước hiện tại; muốn phòng khác sửa dữ liệu
            thì dùng “Trả về”.
          </p>
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t">
          <button
            onClick={close}
            className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-600">
            Đóng
          </button>
          <LoadingButton
            loading={loading}
            disabled={!content.trim() || ids.length === 0}
            onClick={() =>
              onSubmit({
                content: content.trim(),
                mentionUserIds: ids.map(Number),
              })
            }
            className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium disabled:opacity-50">
            Gửi nhắc
          </LoadingButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
