import { formatNumber } from "@/lib/utils";

type SaloVersion = { version: string; build: number };

/**
 * Phiên bản đã gồm build ("1.4.1", "1.4.2", "1.5.1") thì không cần ghi build: `build` lúc đó (1004001) chỉ là số
 * Sparkle so. Bản cũ trước 1.4.1 ("1.3", build 5) thì trả "(build 5)" để phân biệt.
 */
export function saloBuildNote(r: SaloVersion): string | null {
  return r.version.split(".").length >= 3 ? null : `(build ${r.build})`;
}

/** "1.4.1", hoặc "1.3 (build 5)" cho bản cũ. */
export function saloVersionLabel(r: SaloVersion): string {
  const note = saloBuildNote(r);
  return note ? `${r.version} ${note}` : r.version;
}

/** Thời gian còn lại khi tải lên: "còn khoảng 40 giây", "còn khoảng 12 phút", "còn khoảng 1 giờ 5 phút". */
export function formatRemaining(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  if (seconds < 60)
    return `còn khoảng ${Math.max(5, Math.ceil(seconds / 5) * 5)} giây`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `còn khoảng ${minutes} phút`;
  const rest = minutes % 60;
  return `còn khoảng ${Math.floor(minutes / 60)} giờ${rest ? ` ${rest} phút` : ""}`;
}

/** Dung lượng file app: "26.3 MB" (số theo en-US như phần còn lại của POS). */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024)
    return `${formatNumber(bytes / 1024, "en-US", { max: 0 })} KB`;
  return `${formatNumber(bytes / 1024 / 1024, "en-US", { max: 1 })} MB`;
}

/** Thời gian còn lại khi tải lên: "còn khoảng 12 phút", "còn dưới 1 phút". */
export function formatRemaining(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  if (seconds < 60) return "còn dưới 1 phút";
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `còn khoảng ${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  return `còn khoảng ${hours} giờ ${minutes % 60} phút`;
}
