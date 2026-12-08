import { apiClient } from "@/lib/config/api";
import type {
  PublishSaloReleaseResult,
  SaloRelease,
} from "@/lib/types/salo-releases";
import { saloVersionLabel } from "@/components/settings/saloFormat";

/** Tải về file app ~25 MB: chờ lâu hơn 30 s mặc định. */
const DOWNLOAD_TIMEOUT_MS = 10 * 60 * 1000;
/**
 * Tải lên từng đoạn 4 MB: một request ~50 MB bị proxy (Cloudflare → Synology → nginx) cắt sau ~2 phút trên mạng chậm,
 * còn mỗi đoạn nhỏ chỉ mất vài giây và lỗi thì chỉ gửi lại đoạn đó. Backend nhận tối đa 8 MB một đoạn.
 */
export const SALO_CHUNK_BYTES = 4 * 1024 * 1024;
/** Đã gặp mạng tải lên ~50 KB/s: 4 MB mất ~80 s, nên để dư nhiều (lỗi quá giờ vẫn được thử lại). */
const CHUNK_TIMEOUT_MS = 5 * 60 * 1000;
const CHUNK_ATTEMPTS = 3;

/**
 * Phần cần biết trong release.json (do scripts/release-update.sh tạo). `version` gồm cả build ("1.4.1"); `build` là
 * số Sparkle so (1004001), luôn tăng theo phiên bản.
 */
export interface SaloReleaseDescriptor {
  version: string;
  build: number;
  archive: { file: string; length: number };
  dmg: { file: string; length: number };
}

export interface SaloUploadProgress {
  /** Byte đã gửi xong (zip + dmg). */
  sent: number;
  total: number;
  /** File đang gửi, hoặc null khi đang hoàn tất trên server. */
  file: string | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Lỗi mạng / quá giờ / server tạm lỗi: gửi lại được. Lỗi do dữ liệu (400, 403, 409…) thì không. */
function isRetryable(error: unknown): boolean {
  const status = (error as { status?: number }).status ?? 0;
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

/**
 * Đọc release.json và đối chiếu với zip/dmg đã chọn trước khi gửi gì lên, để lỗi (sai tên, sai dung lượng, không
 * mới hơn bản mới nhất) hiện ngay thay vì sau khi tải xong ~50 MB.
 */
export async function readSaloRelease(
  json: File,
  zip: File,
  dmg: File,
  latest?: { version: string; build: number },
): Promise<{ text: string; descriptor: SaloReleaseDescriptor }> {
  const text = await json.text();
  let descriptor: SaloReleaseDescriptor;
  try {
    descriptor = JSON.parse(text) as SaloReleaseDescriptor;
  } catch {
    throw new Error("release.json không đọc được");
  }
  const { version, build, archive, dmg: image } = descriptor;
  if (!version || !Number.isInteger(build) || !archive?.file || !image?.file) {
    throw new Error(
      "release.json thiếu thông tin (phiên bản, build, tên file)",
    );
  }
  if (zip.name !== archive.file || dmg.name !== image.file) {
    throw new Error(
      `Tên file không khớp release.json (cần ${archive.file} và ${image.file})`,
    );
  }
  if (zip.size !== archive.length || dmg.size !== image.length) {
    throw new Error(
      "Dung lượng file không khớp release.json — chọn lại đúng 3 file trong cùng một thư mục dist/",
    );
  }
  if (latest && build <= latest.build) {
    throw new Error(
      `Bản ${saloVersionLabel(descriptor)} phải mới hơn bản mới nhất ở đây (${saloVersionLabel(latest)}). Tăng build hoặc phiên bản rồi build lại.`,
    );
  }
  return { text, descriptor };
}

export const saloReleasesApi = {
  list: () => apiClient.get<SaloRelease[]>("/salo-releases"),

  download: (file: string) =>
    apiClient.getBlob(
      `/salo-releases/files/${encodeURIComponent(file)}`,
      DOWNLOAD_TIMEOUT_MS,
    ),

  uploadChunk: (file: string, offset: number, chunk: Blob) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("offset", String(offset));
    fd.append("chunk", chunk, file);
    return apiClient.postForm<{ received: number }>(
      "/salo-releases/chunks",
      fd,
      CHUNK_TIMEOUT_MS,
    );
  },

  commit: (release: string, notes: string) =>
    apiClient.post<PublishSaloReleaseResult>(
      "/salo-releases/commit",
      { release, ...(notes.trim() ? { notes: notes.trim() } : {}) },
      CHUNK_TIMEOUT_MS,
    ),

  /** Gửi một file theo từng đoạn; lỗi mạng thử lại đoạn đó, lệch vị trí (409) thì gửi lại file từ đầu. */
  uploadFile: async (file: File, onSent: (bytes: number) => void) => {
    let offset = 0;
    let restarts = 0;
    while (offset < file.size) {
      const chunk = file.slice(offset, offset + SALO_CHUNK_BYTES);
      try {
        for (let attempt = 1; ; attempt++) {
          try {
            await saloReleasesApi.uploadChunk(file.name, offset, chunk);
            break;
          } catch (error) {
            if (attempt >= CHUNK_ATTEMPTS || !isRetryable(error)) throw error;
            await sleep(1000 * attempt);
          }
        }
        offset += chunk.size;
        onSent(chunk.size);
      } catch (error) {
        const status = (error as { status?: number }).status;
        if (status !== 409 || restarts >= 2) throw error;
        restarts += 1;
        onSent(-offset);
        offset = 0;
      }
    }
  },
};
