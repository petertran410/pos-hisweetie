"use client";

import { Download, Laptop, Loader2 } from "lucide-react";
import { LoadingButton } from "@/components/ui/LoadingButton";
import { formatDate } from "@/lib/utils";
import { useDownloadSalo2File } from "@/lib/hooks/useSaloReleases";
import {
  SALO2_INSTALLERS,
  type Salo2Release,
} from "@/lib/types/salo-releases";
import { SALO2_INSTALLER_LABEL, formatFileSize } from "./saloFormat";

/** Bản mới nhất + một nút tải cho mỗi bộ cài lần đầu (macOS Apple Silicon / Intel, Windows) + hướng dẫn cài. */
export function SaloDownloadCard({
  latest,
  loading,
  error,
}: {
  latest?: Salo2Release;
  loading: boolean;
  error: Error | null;
}) {
  const download = useDownloadSalo2File();
  const installers = latest
    ? SALO2_INSTALLERS.flatMap((key) => {
        const file = latest.files.find((f) => f.installer === key);
        return file ? [{ key, file }] : [];
      })
    : [];
  const downloading = download.isPending ? download.variables?.file : undefined;

  return (
    <div className="max-w-3xl rounded-lg border bg-white">
      <div className="border-b p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Laptop className="h-4 w-4 text-brand" aria-hidden />
          Tải Salo2 cho macOS và Windows
          {latest && (
            <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
              Bản {latest.version}
            </span>
          )}
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Chọn bộ cài đúng máy để cài lần đầu. Sau đó Salo2 tự nhận bản cập nhật
          mới khi đã kết nối POS bằng tài khoản có quyền này.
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
            <div className="text-sm text-gray-700">
              <div className="font-medium text-gray-900">
                Salo2 {latest.version}
              </div>
              <div className="text-gray-500">
                Phát hành {formatDate(latest.publishedAt)}
                {latest.uploadedBy && ` · ${latest.uploadedBy.name}`}
              </div>
            </div>

            {installers.length === 0 ? (
              <p className="text-sm text-amber-700">
                Bản này chưa có bộ cài để tải (chỉ có gói cập nhật trong app).
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {installers.map(({ key, file }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2">
                    <div className="min-w-0 text-sm">
                      <div className="font-medium text-gray-900">
                        {SALO2_INSTALLER_LABEL[key]}
                      </div>
                      <div className="truncate text-xs text-gray-500">
                        {file.name} · {formatFileSize(file.size)}
                      </div>
                    </div>
                    <LoadingButton
                      onClick={() =>
                        download.mutate({
                          version: latest.version,
                          file: file.name,
                        })
                      }
                      loading={downloading === file.name}
                      loadingText="Đang tải..."
                      disabled={download.isPending}
                      className={`flex shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark ${
                        downloading === file.name ? "" : "disabled:opacity-40"
                      }`}>
                      <Download className="h-4 w-4" />
                      Tải về
                    </LoadingButton>
                  </div>
                ))}
              </div>
            )}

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
              <b>macOS</b>: chọn <b>Apple Silicon</b> cho Mac chip M1 trở lên,{" "}
              <b>Intel</b> cho Mac đời cũ (xem ở menu Apple → Giới thiệu về máy này). Mở
              file .dmg, kéo <b>Salo2</b> vào thư mục <b>Applications</b>. Lần
              mở đầu nếu macOS chặn: vào{" "}
              <b>Cài đặt hệ thống → Quyền riêng tư &amp; Bảo mật</b>, bấm{" "}
              <b>Vẫn mở</b> ở dòng nói về Salo2.
            </li>
            <li>
              <b>Windows</b>: chạy file Setup .exe. Nếu Windows báo &quot;Windows
              đã bảo vệ PC của bạn&quot;, bấm <b>Thông tin thêm → Vẫn chạy</b>.
            </li>
            <li>
              Trong Salo2: đăng nhập Zalo, rồi vào <b>Cài đặt → POS</b> để kết
              nối POS. Từ đó Salo2 tự kiểm tra và nhận bản mới. Cài bản mới đè
              lên bản cũ không mất dữ liệu.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
