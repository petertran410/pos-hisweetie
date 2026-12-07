import { apiClient } from "@/lib/config/api";
import type {
  PublishSaloReleaseResult,
  SaloRelease,
} from "@/lib/types/salo-releases";

/** Tải lên / tải về file app ~25–50 MB: chờ lâu hơn 30 s mặc định. */
const FILE_TIMEOUT_MS = 10 * 60 * 1000;

export const saloReleasesApi = {
  list: () => apiClient.get<SaloRelease[]>("/salo-releases"),

  download: (file: string) =>
    apiClient.getBlob(
      `/salo-releases/files/${encodeURIComponent(file)}`,
      FILE_TIMEOUT_MS,
    ),

  /** 3 file trong thư mục dist/Salo-<phiên bản>-<build>/ do script phát hành tạo. */
  publish: (files: File[], notes: string) => {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    if (notes.trim()) fd.append("notes", notes.trim());
    return apiClient.postForm<PublishSaloReleaseResult>(
      "/salo-releases",
      fd,
      FILE_TIMEOUT_MS,
    );
  },
};
