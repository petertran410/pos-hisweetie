import { formatNumber } from "@/lib/utils";

/** Dung lượng file app: "26.3 MB" (số theo en-US như phần còn lại của POS). */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024)
    return `${formatNumber(bytes / 1024, "en-US", { max: 0 })} KB`;
  return `${formatNumber(bytes / 1024 / 1024, "en-US", { max: 1 })} MB`;
}
