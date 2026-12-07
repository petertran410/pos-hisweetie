import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { saloReleasesApi } from "@/lib/api/salo-releases";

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

export function usePublishSaloRelease() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ files, notes }: { files: File[]; notes: string }) =>
      saloReleasesApi.publish(files, notes),
    onSuccess: (release) => {
      queryClient.invalidateQueries({ queryKey: SALO_RELEASES_KEY });
      toast.success(
        `Đã phát hành Salo ${release.version} (build ${release.build})`,
      );
    },
    onError: (e: Error) => toast.error(e.message || "Tải bản mới lên thất bại"),
  });
}
