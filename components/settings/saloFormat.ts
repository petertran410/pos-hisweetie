import { formatNumber } from "@/lib/utils";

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
