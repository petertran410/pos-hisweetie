"use client";

import { useRef, useState } from "react";
import { FileArchive, Upload, X } from "lucide-react";
import { LoadingButton } from "@/components/ui/LoadingButton";
import {
  readSaloRelease,
  type SaloUploadProgress,
} from "@/lib/api/salo-releases";
import {
  pickSaloFiles,
  usePublishSaloRelease,
} from "@/lib/hooks/useSaloReleases";
import type { SaloRelease } from "@/lib/types/salo-releases";
import {
  formatFileSize,
  formatRemaining,
  saloVersionLabel,
} from "./saloFormat";
import { progress, percent } from "motion";
import { div } from "motion/react-client";

/** Dưới mức này (≈ 4 MB mất hơn 20 giây) thì nhắc giữ trang mở. */
const SLOW_UPLOAD_BYTES_PER_SECOND = 200 * 1024;

const input =
  "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand";

/** Đủ đúng 3 file: release.json + Salo-….zip + Salo-….dmg (thư mục script tạo ra). */
function checkFiles(files: File[]): string | null {
  if (files.length === 0) return null;
  const ext = (f: File) => f.name.toLowerCase().split(".").pop();
  const count = (e: string) => files.filter((f) => ext(f) === e).length;
  if (
    files.length !== 3 ||
    count("json") !== 1 ||
    count("zip") !== 1 ||
    count("dmg") !== 1
  ) {
    return "Cần đúng 3 file: release.json, Salo-….zip và Salo-….dmg";
  }
  return null;
}

/** Tải bản mới lên (quyền salo:manage). */
export function SaloPublishCard({ latest }: { latest?: SaloRelease }) {
  const publish = usePublishSaloRelease();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [notes, setNotes] = useState("");
  /** release.json đối chiếu với zip/dmg ngay khi chọn (sai tên, dung lượng, build cũ → báo trước khi gửi). */
  const [mismatch, setMismatch] = useState<string | null>(null);
  const [progress, setProgress] = useState<SaloUploadProgress | null>(null);
  /** Lúc bắt đầu gửi và tốc độ trung bình: trên mạng chậm (~50 KB/s) mỗi đoạn mất cả phút, nên hiện tốc độ + thời gian còn lại. */
  const startedAt = useRef(0);
  const [speed, setSpeed] = useState(0);
  const problem = checkFiles(files) ?? mismatch;
  const percent = progress?.total
    ? Math.floor((progress.sent / progress.total) * 100)
    : 0;

  const choose = (next: File[]) => {
    setFiles(next);
    setMismatch(null);
    const { json, zip, dmg } = pickSaloFiles(next);
    if (checkFiles(next) || !json || !zip || !dmg) return;
    readSaloRelease(json, zip, dmg, latest).catch((e: Error) =>
      setMismatch(e.message)
    );
  };

  const pick = (list: FileList | null) => {
    if (list?.length) choose(Array.from(list));
  };

  const onProgress = (next: SaloUploadProgress) => {
    setProgress(next);
    const seconds = (Date.now() - startedAt.current) / 1000;
    if (next.sent > 0 && seconds > 0) setSpeed(next.sent / seconds);
  };

  const submit = () => {
    startedAt.current = Date.now();
    setSpeed(0);
    publish.mutate(
      { files, notes, latest, onProgress },
      {
        onSuccess: () => {
          setFiles([]);
          setNotes("");
        },
        onSettled: () => setProgress(null),
      }
    );
  };

  return (
    <div className="max-w-2xl rounded-lg border bg-white">
      <div className="border-b p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Upload className="h-4 w-4 text-brand" aria-hidden />
          Tải bản mới lên
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Trong repo zalo-swift-re chạy{" "}
          <code className="rounded bg-gray-100 px-1 text-xs">
            SALO_VERSION=1.4 ./scripts/release-update.sh
          </code>
          , rồi chọn cả 3 file trong thư mục{" "}
          <code className="rounded bg-gray-100 px-1 text-xs">
            dist/Salo-1.4.1/
          </code>
          . Build đánh lại từ 1 cho mỗi phiên bản (1.4.1, 1.4.2, rồi 1.5.1…) và
          bản mới phải mới hơn bản mới nhất ở đây
          {latest ? ` (${saloVersionLabel(latest)})` : ""}.
        </p>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <div
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files);
          }}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileInputRef.current?.click()}
          className="cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors hover:border-brand hover:bg-brand-soft">
          <FileArchive className="mx-auto mb-2 h-8 w-8 text-gray-400" />
          <p className="text-sm text-gray-600">
            Kéo thả 3 file vào đây hoặc{" "}
            <span className="font-medium text-brand">nhấn để chọn file</span>
          </p>
          <p className="text-xs text-gray-400">release.json, .zip, .dmg</p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".json,.zip,.dmg"
            onChange={(e) => {
              pick(e.target.files);
              e.target.value = "";
            }}
            className="hidden"
          />
        </div>

        {files.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {files.map((f) => (
              <div
                key={f.name}
                className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm">
                <span className="truncate text-gray-700">{f.name}</span>
                <span className="ml-3 flex shrink-0 items-center gap-2 text-xs text-gray-500">
                  {formatFileSize(f.size)}
                  <button
                    type="button"
                    onClick={() => choose(files.filter((x) => x !== f))}
                    disabled={publish.isPending}
                    className="rounded p-0.5 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                    title="Bỏ file">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
            ))}
            {problem && <p className="text-xs text-red-600">{problem}</p>}
          </div>
        )}

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Ghi chú thay đổi
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            maxLength={5000}
            placeholder={"- Thêm …\n- Sửa lỗi …"}
            className={input}
          />
          <p className="mt-1 text-xs text-gray-400">
            Hiện trong cửa sổ cập nhật của Salo. Viết được Markdown (gạch đầu
            dòng, **đậm**).
          </p>
        </div>

        {publish.isPending && progress && (
          <div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {progress.file
                ? `Đang gửi ${progress.file} · ${formatFileSize(progress.sent)} / ${formatFileSize(progress.total)} (${percent}%)`
                : "Đã gửi xong, đang kiểm tra và phát hành…"}
              {progress.file &&
                (speed > 0
                  ? ` · ${formatFileSize(speed)}/s · ${formatRemaining((progress.total - progress.sent) / speed)}`
                  : " · đang đo tốc độ…")}
            </p>
            {progress.file &&
              speed > 0 &&
              speed < SLOW_UPLOAD_BYTES_PER_SECOND && (
                <p className="mt-1 text-xs text-amber-700">
                  Mạng tải lên đang chậm: cứ để trang mở, đừng tải lại hay đóng
                  trang cho tới khi xong.
                </p>
              )}
          </div>
        )}

        <div className="flex justify-end">
          <LoadingButton
            onClick={submit}
            loading={publish.isPending}
            loadingText={
              progress?.file ? `Đang tải lên ${percent}%` : "Đang phát hành..."
            }
            disabled={files.length === 0 || !!problem}
            className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-40">
            <Upload className="h-4 w-4" />
            Phát hành
          </LoadingButton>
        </div>
      </div>
    </div>
  );
}
