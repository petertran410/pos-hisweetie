import { toast } from "sonner";

// Đẩy hàng loạt theo lô nhỏ: backend gửi tuần tự, nghỉ giữa các chứng từ và tự
// thử lại khi MISA chập chờn, nên mỗi lô cần thời gian. Mỗi request tối đa 90s
// (dưới giới hạn 100s của Cloudflare).
export const BULK_CHUNK_SIZE = 5;
export const BULK_CHUNK_TIMEOUT_MS = 90_000;
// Một lô lỗi kết nối/timeout (backend có thể vẫn đang xử lý lô đó): nghỉ rồi
// chạy tiếp, để đợt đẩy dài (hàng nghìn chứng từ) không dừng vì 1 lần chập chờn.
// Chỉ dừng hẳn khi nhiều lô liên tiếp đều lỗi (mạng/MISA đang có sự cố) để
// không dồn request lên MISA.
const BULK_FAILED_CHUNK_PAUSE_MS = 30_000;
const BULK_MAX_CONSECUTIVE_FAILED_CHUNKS = 3;

/** Chờ `ms`, kết thúc sớm nếu người dùng bấm Dừng. */
function waitOrAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
}

export interface ChunkedPushSummary<R> {
  total: number;
  results: R[];
  /** Lô bị lỗi kết nối/timeout: backend có thể vẫn đang xử lý, chưa rõ kết quả. */
  unknownCodes: string[];
  /** Lý do lỗi của lô chứa từng mã trong `unknownCodes`. */
  unknownReasons: Record<string, string>;
  /** Các mã chưa gửi vì đã dừng (lỗi liên tiếp hoặc người dùng bấm Dừng). */
  notSentCodes: string[];
  /** Lỗi của lô gần nhất bị lỗi. */
  stopError: string | null;
  /** Người dùng bấm Dừng giữa chừng. */
  stoppedByUser: boolean;
}

/**
 * Gửi `codes` theo lô BULK_CHUNK_SIZE qua `sendChunk`, hiện tiến độ bằng toast.
 * Lô lỗi kết nối → ghi "chưa rõ kết quả", nghỉ rồi chạy tiếp; dừng hẳn sau
 * BULK_MAX_CONSECUTIVE_FAILED_CHUNKS lô lỗi liên tiếp hoặc khi `signal` abort
 * (lô đang chạy vẫn chạy cho xong).
 */
export async function runChunkedMisaPush<R>(
  codes: string[],
  sendChunk: (chunk: string[], timeoutMs: number) => Promise<R[]>,
  opts: { unit: string; signal?: AbortSignal }
): Promise<ChunkedPushSummary<R>> {
  const { unit, signal } = opts;
  const summary: ChunkedPushSummary<R> = {
    total: codes.length,
    results: [],
    unknownCodes: [],
    unknownReasons: {},
    notSentCodes: [],
    stopError: null,
    stoppedByUser: false,
  };
  const progressText = (done: number) =>
    `Đang đẩy ${done}/${codes.length} ${unit} lên Misa…`;
  const toastId = toast.loading(progressText(0));
  let consecutiveFailures = 0;

  try {
    for (let i = 0; i < codes.length; i += BULK_CHUNK_SIZE) {
      if (signal?.aborted) {
        summary.stoppedByUser = true;
        summary.notSentCodes = codes.slice(i);
        break;
      }
      const chunk = codes.slice(i, i + BULK_CHUNK_SIZE);

      try {
        const results = await sendChunk(chunk, BULK_CHUNK_TIMEOUT_MS);
        summary.results.push(...results);
        consecutiveFailures = 0;
      } catch (error) {
        // Lô lỗi kết nối có thể vẫn đang chạy ở backend → chưa rõ kết quả.
        const reason =
          error instanceof Error && error.message
            ? error.message
            : "Lỗi kết nối";
        summary.stopError = reason;
        summary.unknownCodes.push(...chunk);
        for (const code of chunk) summary.unknownReasons[code] = reason;
        consecutiveFailures++;

        if (consecutiveFailures >= BULK_MAX_CONSECUTIVE_FAILED_CHUNKS) {
          summary.notSentCodes = codes.slice(i + BULK_CHUNK_SIZE);
          break;
        }

        // Nghỉ cho backend xử lý xong lô đó / MISA ổn lại rồi chạy tiếp.
        const done = Math.min(i + BULK_CHUNK_SIZE, codes.length);
        toast.loading(
          `Lô lỗi (${reason}), nghỉ ${BULK_FAILED_CHUNK_PAUSE_MS / 1000} giây rồi chạy tiếp… ${done}/${codes.length}`,
          { id: toastId }
        );
        await waitOrAbort(BULK_FAILED_CHUNK_PAUSE_MS, signal);
        continue;
      }

      toast.loading(progressText(Math.min(i + BULK_CHUNK_SIZE, codes.length)), {
        id: toastId,
      });
    }
  } finally {
    toast.dismiss(toastId);
  }

  return summary;
}
