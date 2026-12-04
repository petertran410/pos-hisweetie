"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

/**
 * Nhập số kiện từng hoá đơn / phiếu ký gửi khi chọn (tick / quét QR): hộp nhập lần lượt theo hàng đợi.
 * Dùng chung cho phiếu loading và báo đơn giao hàng.
 */
const GHOST_ID = "pkg-prompt-ghost";

/** Click nằm trong hộp nhập số kiện (để handler click-outside của form bỏ qua) */
export const isInPackagesPrompt = (target: EventTarget | null) =>
  !!(target as Element | null)?.closest?.("[data-pkg-modal]");

export function usePackagesPrompt<K extends string | number>(
  packages: Record<K, number>,
  setPackages: (update: (prev: Record<K, number>) => Record<K, number>) => void
) {
  const [queue, setQueue] = useState<K[]>([]);
  const [draft, setDraft] = useState("");
  const current = queue.length ? queue[0] : null;

  useEffect(() => {
    if (current != null)
      setDraft(packages[current] ? String(packages[current]) : "");
    // chỉ điền lại khi sang chứng từ khác
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  return {
    queue,
    current,
    draft,
    setDraft,
    ask: (key: K, fromTap: boolean) => {
      // iOS chỉ bật bàn phím khi focus ngay trong thao tác chạm → focus ô ẩn trước, hộp mở ra chuyển focus sang ô thật
      if (fromTap)
        document.getElementById(GHOST_ID)?.focus({ preventScroll: true });
      setQueue((q) => (q.includes(key) ? q : [...q, key]));
    },
    confirm: () => {
      const n = Math.floor(Number(draft));
      if (current == null || !(n > 0)) return;
      setPackages((prev) => ({ ...prev, [current]: n }));
      setQueue((q) => q.slice(1));
    },
    drop: (key: K) => setQueue((q) => q.filter((k) => k !== key)),
    reset: () => setQueue([]),
  };
}

export type PackagesPrompt<K extends string | number> = ReturnType<
  typeof usePackagesPrompt<K>
>;

/** Hộp nhập số kiện (bàn phím số) + ô ẩn giữ bàn phím trên iOS */
export function PackagesPromptModal<K extends string | number>({
  prompt,
  title,
  subtitle,
  onRemove,
  removeDisabled,
}: {
  prompt: PackagesPrompt<K>;
  title?: string;
  subtitle?: string;
  onRemove: (key: K) => void;
  removeDisabled?: boolean;
}) {
  const { current, draft, setDraft, queue } = prompt;
  return (
    <>
      <input
        id={GHOST_ID}
        type="text"
        inputMode="numeric"
        aria-hidden
        tabIndex={-1}
        className="fixed top-0 left-0 h-0 w-0 opacity-0 pointer-events-none text-base"
      />
      {current != null && (
        <div className="fixed inset-0 z-[80] bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
          <div
            data-pkg-modal
            role="dialog"
            aria-modal="true"
            aria-labelledby="pkg-modal-title"
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-lg p-4 sm:p-5 space-y-3">
            <div>
              <h3 id="pkg-modal-title" className="text-lg font-semibold">
                Số kiện · {title}
              </h3>
              <p className="text-sm text-gray-500 truncate">{subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setDraft(String(Math.max(1, (Number(draft) || 0) - 1)))
                }
                disabled={!(Number(draft) > 1)}
                aria-label="Giảm số kiện"
                // giữ focus ở ô nhập → bàn phím không bị đóng
                onMouseDown={(e) => e.preventDefault()}
                className="w-14 h-14 flex-shrink-0 flex items-center justify-center border rounded-lg hover:bg-gray-50 active:bg-gray-100 disabled:opacity-40">
                <Minus className="w-5 h-5" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                enterKeyHint="done"
                autoFocus
                value={draft}
                onChange={(e) =>
                  setDraft(e.target.value.replace(/\D/g, "").slice(0, 5))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    prompt.confirm();
                  }
                }}
                aria-label="Số kiện"
                placeholder="Nhập số kiện"
                className="flex-1 min-w-0 h-14 border rounded-lg px-3 text-2xl text-center"
              />
              <button
                type="button"
                onClick={() =>
                  setDraft(String(Math.min(99999, (Number(draft) || 0) + 1)))
                }
                aria-label="Tăng số kiện"
                // giữ focus ở ô nhập → bàn phím không bị đóng
                onMouseDown={(e) => e.preventDefault()}
                className="w-14 h-14 flex-shrink-0 flex items-center justify-center border rounded-lg hover:bg-gray-50 active:bg-gray-100">
                <Plus className="w-5 h-5" />
              </button>
            </div>
            {queue.length > 1 && (
              <p className="text-xs text-gray-500">
                Còn {queue.length - 1} chứng từ chờ nhập số kiện
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onRemove(current)}
                disabled={removeDisabled}
                className="flex-1 border rounded-lg py-3 sm:py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                Bỏ chọn
              </button>
              <button
                type="button"
                onClick={prompt.confirm}
                disabled={!(Number(draft) > 0)}
                className="flex-1 rounded-lg py-3 sm:py-2 bg-brand text-white font-medium disabled:opacity-50">
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Ô số kiện có nút −/+ trên từng dòng chứng từ; − ở 1 → onZero (hỏi bỏ chứng từ) */
export function PackageStepper({
  code,
  value,
  onChange,
  onZero,
  disabled,
  zeroDisabled,
}: {
  code: string;
  value: number | undefined;
  onChange: (n: number) => void;
  onZero: () => void;
  disabled?: boolean;
  /** Không cho bỏ chứng từ → − dừng ở 1 */
  zeroDisabled?: boolean;
}) {
  const v = value ?? 0;
  const set = (n: number) => onChange(Math.max(0, Math.min(99999, n)));
  return (
    <div className="flex items-center gap-1.5 text-sm text-gray-600 flex-shrink-0">
      <button
        type="button"
        onClick={() => (v > 1 ? set(v - 1) : onZero())}
        disabled={disabled || (!(v > 1) && zeroDisabled)}
        aria-label={`Giảm số kiện ${code}`}
        className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center border rounded hover:bg-gray-50 active:bg-gray-100 disabled:opacity-40">
        <Minus className="w-4 h-4" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={v ? String(v) : ""}
        onChange={(e) => set(Number(e.target.value.replace(/\D/g, "")) || 0)}
        aria-label={`Số kiện ${code}`}
        placeholder="0"
        disabled={disabled}
        className={`w-14 h-10 sm:h-8 border rounded px-1 text-base sm:text-sm text-center disabled:bg-gray-50 disabled:text-gray-500 ${
          v > 0 ? "" : "border-red-300"
        }`}
      />
      <button
        type="button"
        onClick={() => set(v + 1)}
        disabled={disabled}
        aria-label={`Tăng số kiện ${code}`}
        className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center border rounded hover:bg-gray-50 active:bg-gray-100 disabled:opacity-40">
        <Plus className="w-4 h-4" />
      </button>
      <span className="ml-0.5">kiện</span>
    </div>
  );
}
