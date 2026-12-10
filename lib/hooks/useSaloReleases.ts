import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  readSaloRelease,
  saloReleasesApi,
  type SaloUploadProgress,
} from "@/lib/api/salo-releases";
import { saloVersionLabel } from "@/components/settings/saloFormat";

const SALO_RELEASES_KEY = ["saloReleases"];

export function useSaloReleases() {
  return useQuery({
    queryKey: SALO_RELEASES_KEY,
    queryFn: () => saloReleasesApi.list(),
  });
}

/** Tải file (cần đăng nhập) rồi lưu về máy với đúng tên file. */
export function useDownloadSaloFile() {
  return useMutation({
    mutationFn: async (file: string) => {
      const blob = await saloReleasesApi.download(file);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    onError: (e: Error) => toast.error(e.message || "Tải file thất bại"),
  });
}

/** Cách chọn 3 file: release.json + Salo-….zip + Salo-….dmg. */
export function pickSaloFiles(files: File[]) {
  const ext = (f: File) => f.name.toLowerCase().split(".").pop();
  return {
    json: files.find((f) => ext(f) === "json"),
    zip: files.find((f) => ext(f) === "zip"),
    dmg: files.find((f) => ext(f) === "dmg"),
  };
}

/**
 * Phát hành: kiểm tra release.json với 2 file app, gửi zip rồi dmg theo từng đoạn 1 MB (báo tiến độ qua `onProgress`),
 * rồi bảo server hoàn tất.
 */
export function usePublishSaloRelease() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      files,
      notes,
      latest,
      onProgress,
    }: {
      files: File[];
      notes: string;
      latest?: { version: string; build: number };
      onProgress: (progress: SaloUploadProgress) => void;
    }) => {
      const { json, zip, dmg } = pickSaloFiles(files);
      if (!json || !zip || !dmg) {
        throw new Error(
          "Cần đủ 3 file: release.json, Salo-….zip và Salo-….dmg",
        );
      }
      const { text } = await readSaloRelease(json, zip, dmg, latest);
      const total = zip.size + dmg.size;
      let sent = 0;
      for (const file of [zip, dmg]) {
        onProgress({ sent, total, file: file.name });
        await saloReleasesApi.uploadFile(file, (bytes) => {
          sent += bytes;
          onProgress({ sent, total, file: file.name });
        });
      }
      onProgress({ sent: total, total, file: null });
      return saloReleasesApi.commit(text, notes);
    },
    onSuccess: (release) => {
      queryClient.invalidateQueries({ queryKey: SALO_RELEASES_KEY });
      toast.success(`Đã phát hành Salo ${saloVersionLabel(release)}`);
    },
    onError: (e: Error) => toast.error(e.message || "Tải bản mới lên thất bại"),
  });
}
