"use client";

import { useRef, useState } from "react";
import { FileArchive, Upload, X } from "lucide-react";
import { LoadingButton } from "@/components/ui/LoadingButton";
import {
  SALO2_MANIFEST_NAME,
  pickSalo2Files,
  readSalo2Release,
  type SaloUploadProgress,
} from "@/lib/api/salo-releases";
import { usePublishSalo2Release } from "@/lib/hooks/useSaloReleases";
import type { Salo2Manifest, Salo2Release } from "@/lib/types/salo-releases";
import {
  formatFileSize,
  formatRemaining,
  salo2FileLabel,
} from "./saloFormat";

/** Dưới mức này (≈ 1 MB mất hơn 5 giây) thì nhắc giữ trang mở. */
const SLOW_UPLOAD_BYTES_PER_SECOND = 200 * 1024;

const input =
  "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand";

/** Tải bản mới lên (quyền salo:manage). */
export function SaloPublishCard({ latest }: { latest?: Salo2Release }) {
  const publish = usePublishSalo2Release();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [notes, setNotes] = useState("");
  /** salo2-release.json đối chiếu với các file ngay khi chọn (thiếu / thừa file, sai dung lượng, bản cũ → báo trước khi gửi). */
  const [mismatch, setMismatch] = useState<string | null>(null);
  const [manifest, setManifest] = useState<Salo2Manifest | null>(null);
  /** Lần chọn mới nhất: kết quả đọc JSON của lần chọn cũ (đọc xong muộn) thì bỏ qua. */
  const checkId = useRef(0);
  const [progress, setProgress] = useState<SaloUploadProgress | null>(null);
  /** Lúc bắt đầu gửi và tốc độ trung bình: trên mạng chậm (~50 KB/s) mỗi đoạn mất cả phút, nên hiện tốc độ + thời gian còn lại. */
  const startedAt = useRef(0);
  const [speed, setSpeed] = useState(0);
  const picked = pickSalo2Files(files);
  const problem = files.length === 0 ? null : (picked.problem ?? mismatch);
  const checking = files.length > 0 && !problem && !manifest;
  const percent = progress?.total
    ? Math.floor((progress.sent / progress.total) * 100)
    : 0;

  const choose = (next: File[]) => {
    setFiles(next);
    setMismatch(null);
    setManifest(null);
    const id = ++checkId.current;
    const { manifest: json, packages, problem: bad } = pickSalo2Files(next);
    if (next.length === 0 || bad || !json) return;
    readSalo2Release(json, packages, latest).then(
      (m) => id === checkId.current && setManifest(m),
      (e: Error) => id === checkId.current && setMismatch(e.message),
    );
  };

  /** Thêm vào các file đã chọn (chọn nhiều lần được); trùng tên thì lấy file mới. */
  const pick = (list: FileList | null) => {
    if (!list?.length) return;
    const added = Array.from(list);
    const names = new Set(added.map((f) => f.name));
    choose([...files.filter((f) => !names.has(f.name)), ...added]);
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
          checkId.current += 1;
          setFiles([]);
          setNotes("");
          setManifest(null);
          setMismatch(null);
        },
        onSettled: () => setProgress(null),
      }
    );
  };

  /** Vai trò của file theo salo2-release.json (sau khi đọc xong). */
  const roleOf = (f: File) => {
    if (f.name === picked.manifest?.name) return "Mô tả bản phát hành";
    const entry = manifest?.files.find((m) => m.name === f.name);
    return entry ? salo2FileLabel(entry) : null;
  };
  /** JSON lên đầu, các file đóng gói theo thứ tự trong salo2-release.json. */
  const shown = [...files].sort((a, b) => {
    const rank = (f: File) =>
      f === picked.manifest
        ? -1
        : (manifest?.files.findIndex((m) => m.name === f.name) ?? 0);
    return rank(a) - rank(b);
  });

  return (
    <div className="max-w-3xl rounded-lg border bg-white">
      <div className="border-b p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Upload className="h-4 w-4 text-brand" aria-hidden />
          Tải bản mới lên
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Trong repo Salo2, sau khi đóng gói chạy{" "}
          <code className="rounded bg-gray-100 px-1 text-xs">
            python3 scripts/salo2-release-manifest.py --dist dist
          </code>{" "}
          để tạo{" "}
          <code className="rounded bg-gray-100 px-1 text-xs">
            {SALO2_MANIFEST_NAME}
          </code>
          , rồi chọn file đó cùng mọi file nó liệt kê trong thư mục{" "}
          <code className="rounded bg-gray-100 px-1 text-xs">dist/</code> (gói
          cập nhật .tar.gz / .zip và bộ cài .dmg / .exe). Phiên bản mới phải mới
          hơn bản mới nhất ở đây{latest ? ` (${latest.version})` : ""}.
        </p>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <div
          onDrop={(e) => {
            e.preventDefault();
            if (!publish.isPending) pick(e.dataTransfer.files);
          }}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => !publish.isPending && fileInputRef.current?.click()}
          className="cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors hover:border-brand hover:bg-brand-soft">
          <FileArchive className="mx-auto mb-2 h-8 w-8 text-gray-400" />
          <p className="text-sm text-gray-600">
            Kéo thả các file vào đây hoặc{" "}
            <span className="font-medium text-brand">nhấn để chọn file</span>
          </p>
          <p className="text-xs text-gray-400">
            {SALO2_MANIFEST_NAME}, .tar.gz, .zip, .dmg, .exe
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".json,.gz,.zip,.dmg,.exe,.AppImage"
            onChange={(e) => {
              pick(e.target.files);
              e.target.value = "";
            }}
            className="hidden"
          />
        </div>

        {files.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {shown.map((f) => {
              const role = roleOf(f);
              return (
                <div
                  key={f.name}
                  className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm">
                  <span className="min-w-0 truncate text-gray-700">
                    {f.name}
                    {role && (
                      <span className="ml-2 text-xs text-gray-400">{role}</span>
                    )}
                  </span>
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
              );
            })}
            {problem ? (
              <p className="text-xs text-red-600">{problem}</p>
            ) : checking ? (
              <p className="text-xs text-gray-500">
                Đang đối chiếu với {SALO2_MANIFEST_NAME}…
              </p>
            ) : (
              manifest && (
                <p className="text-xs text-green-700">
                  Sẵn sàng phát hành Salo2 {manifest.version} ·{" "}
                  {manifest.files.length} file ·{" "}
                  {formatFileSize(
                    manifest.files.reduce((sum, m) => sum + m.size, 0)
                  )}
                </p>
              )
            )}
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
            Hiện trong thông báo cập nhật của Salo2. Viết được Markdown (gạch đầu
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
            disabled={!manifest || !!problem}
            className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-40">
            <Upload className="h-4 w-4" />
            Phát hành{manifest ? ` ${manifest.version}` : ""}
          </LoadingButton>
        </div>
      </div>
    </div>
  );
}
