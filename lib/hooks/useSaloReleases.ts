import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  pickSalo2Files,
  readSalo2Release,
  salo2ReleasesApi,
  type SaloUploadProgress,
} from "@/lib/api/salo-releases";

const SALO2_RELEASES_KEY = ["salo2Releases"];

export function useSalo2Releases() {
  return useQuery({
    queryKey: SALO2_RELEASES_KEY,
    queryFn: () => salo2ReleasesApi.list(),
  });
}

/** Tải file (cần đăng nhập) rồi lưu về máy với đúng tên file. */
export function useDownloadSalo2File() {
  return useMutation({
    mutationFn: async ({ version, file }: { version: string; file: string }) => {
      const blob = await salo2ReleasesApi.download(version, file);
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

/** Gỡ một bản đã phát hành (quyền salo:manage). */
export function useDeleteSalo2Release() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (version: string) => {
      await salo2ReleasesApi.remove(version);
      return version;
    },
    onSuccess: (version) => {
      queryClient.invalidateQueries({ queryKey: SALO2_RELEASES_KEY });
      toast.success(`Đã gỡ Salo2 ${version}`);
    },
    onError: (e: Error) => toast.error(e.message || "Gỡ bản phát hành thất bại"),
  });
}

/**
 * Phát hành: kiểm tra salo2-release.json với các file đã chọn, gửi lần lượt từng file theo đoạn 1 MB (báo tiến độ qua
 * `onProgress`), rồi bảo server hoàn tất với danh sách file lấy từ salo2-release.json.
 */
export function usePublishSalo2Release() {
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
      latest?: { version: string };
      onProgress: (progress: SaloUploadProgress) => void;
    }) => {
      const { manifest: manifestFile, packages, problem } = pickSalo2Files(files);
      if (problem || !manifestFile) throw new Error(problem ?? "Thiếu file");
      const manifest = await readSalo2Release(manifestFile, packages, latest);
      const byName = new Map(packages.map((f) => [f.name, f]));
      const ordered = manifest.files.map((f) => byName.get(f.name)!);
      const total = ordered.reduce((sum, f) => sum + f.size, 0);
      let sent = 0;
      for (const file of ordered) {
        onProgress({ sent, total, file: file.name });
        await salo2ReleasesApi.uploadFile(manifest.version, file, (bytes) => {
          sent += bytes;
          onProgress({ sent, total, file: file.name });
        });
      }
      onProgress({ sent: total, total, file: null });
      return salo2ReleasesApi.commit({
        version: manifest.version,
        notes: notes.trim(),
        files: manifest.files.map(({ name, platform, installer, sha256, sig }) => ({
          name,
          platform,
          installer,
          sha256,
          sig,
        })),
      });
    },
    onSuccess: (release) => {
      queryClient.invalidateQueries({ queryKey: SALO2_RELEASES_KEY });
      toast.success(`Đã phát hành Salo2 ${release?.version ?? ""}`.trim());
    },
    onError: (e: Error) => toast.error(e.message || "Tải bản mới lên thất bại"),
  });
}
