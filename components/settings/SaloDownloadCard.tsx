"use client";

import { Download, Laptop, Loader2 } from "lucide-react";
import { LoadingButton } from "@/components/ui/LoadingButton";
import { formatDate } from "@/lib/utils";
import { useDownloadSaloFile } from "@/lib/hooks/useSaloReleases";
import type { SaloRelease } from "@/lib/types/salo-releases";
import { formatFileSize, saloBuildNote } from "./saloFormat";

/** Bản mới nhất + nút tải file cài lần đầu (.dmg) + hướng dẫn cài. */
export function SaloDownloadCard({
  latest,
  loading,
  error,
}: {
  latest?: SaloRelease;
  loading: boolean;
  error: Error | null;
}) {
  const download = useDownloadSaloFile();

  return (
    <div className="max-w-2xl rounded-lg border bg-white">
      <div className="border-b p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Laptop className="h-4 w-4 text-brand" aria-hidden />
          Tải Salo cho Mac
          {latest && (
            <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
              Bản {latest.version}
            </span>
          )}
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Dùng file này để cài lần đầu. Sau đó Salo tự nhận bản cập nhật mới khi
          đã kết nối POS bằng tài khoản có quyền này.
        </p>
      </div>

      <div className="flex flex-col gap-4 p-4">
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Đang tải...
          </p>
        ) : error ? (
          <p className="text-sm text-red-600">
            {error.message || "Không tải được danh sách phiên bản"}
          </p>
        ) : !latest ? (
          <p className="text-sm text-gray-500">
            Chưa có phiên bản nào được tải lên.
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4">
              <div className="text-sm text-gray-700">
                <div className="font-medium text-gray-900">
                  Salo {latest.version}
                  {saloBuildNote(latest) && (
                    <span className="font-normal text-gray-500">
                      {" "}
                      {saloBuildNote(latest)}
                    </span>
                  )}
                </div>
                <div className="text-gray-500">
                  {formatDate(latest.publishedAt)} ·{" "}
                  {formatFileSize(latest.dmg.length)} · macOS{" "}
                  {latest.minimumSystemVersion} trở lên
                  {latest.hardwareRequirements === "arm64" &&
                    ", Mac chip Apple (M1 trở lên)"}
                </div>
              </div>
              <LoadingButton
                onClick={() => download.mutate(latest.dmg.file)}
                loading={download.isPending}
                loadingText="Đang tải..."
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark">
                <Download className="h-4 w-4" />
                Tải file cài (.dmg)
              </LoadingButton>
            </div>
            {latest.notes && (
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Có gì mới
                </label>
                <p className="whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                  {latest.notes}
                </p>
              </div>
            )}
          </>
        )}

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Cách cài
          </label>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-600">
            <li>
              Mở file .dmg, kéo <b>Salo</b> vào thư mục <b>Applications</b>. Cài
              bản mới đè lên bản cũ không mất dữ liệu.
            </li>
            <li>
              Lần mở đầu tiên macOS sẽ chặn vì app không lên App Store: vào{" "}
              <b>Cài đặt hệ thống → Quyền riêng tư &amp; Bảo mật</b>, bấm{" "}
              <b>Vẫn mở</b> ở dòng nói về Salo.
            </li>
            <li>
              Trong Salo: đăng nhập Zalo, rồi vào <b>Cài đặt → POS</b> để kết
              nối POS. Từ đó Salo tự kiểm tra bản mới mỗi 6 giờ (hoặc bấm{" "}
              <b>Salo → Kiểm tra cập nhật…</b>).
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
