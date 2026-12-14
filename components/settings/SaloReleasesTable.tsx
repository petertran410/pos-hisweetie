"use client";

import { useState } from "react";
import { Download, History, Loader2, Trash2 } from "lucide-react";
import { TablePagination, paginate } from "@/components/shared/TablePagination";
import { formatDate } from "@/lib/utils";
import { useCan } from "@/lib/hooks/useCan";
import {
  useDeleteSalo2Release,
  useDownloadSalo2File,
} from "@/lib/hooks/useSaloReleases";
import {
  SALO2_INSTALLERS,
  SALO2_UPDATE_PLATFORMS,
  type Salo2Release,
  type Salo2ReleaseFile,
} from "@/lib/types/salo-releases";
import { formatFileSize, salo2FileLabel } from "./saloFormat";

const LIMIT = 10;

/** Bộ cài trước (theo thứ tự nút tải), rồi tới gói cập nhật. */
function fileOrder(f: Salo2ReleaseFile): number {
  if (f.installer) {
    const i = (SALO2_INSTALLERS as readonly string[]).indexOf(f.installer);
    return i < 0 ? 50 : i;
  }
  const i = f.platform
    ? (SALO2_UPDATE_PLATFORMS as readonly string[]).indexOf(f.platform)
    : -1;
  return 100 + (i < 0 ? 50 : i);
}

/** Các phiên bản đã phát hành (mới nhất trước); tải lại được file của bản cũ, người quản lý gỡ được bản lỗi. */
export function SaloReleasesTable({ releases }: { releases: Salo2Release[] }) {
  const download = useDownloadSalo2File();
  const remove = useDeleteSalo2Release();
  const canManage = useCan("salo", "manage");
  const [page, setPage] = useState(1);
  const { pageItems, total, page: current } = paginate(releases, page, LIMIT);
  const downloading = download.isPending ? download.variables : undefined;
  const removing = remove.isPending ? remove.variables : undefined;

  const confirmRemove = (version: string) => {
    if (
      window.confirm(
        `Gỡ bản Salo2 ${version}? Các file của bản này sẽ bị xoá khỏi máy chủ, không khôi phục được. Máy chưa cập nhật sẽ nhận bản mới nhất còn lại.`,
      )
    ) {
      remove.mutate(version);
    }
  };

  return (
    <div className="max-w-3xl rounded-lg border bg-white">
      <div className="border-b p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <History className="h-4 w-4 text-brand" aria-hidden />
          Các phiên bản
        </h2>
      </div>
      <div className="overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {[
                "Phiên bản",
                "Ngày phát hành",
                "Người tải lên",
                "File",
                "Ghi chú",
                ...(canManage ? [""] : []),
              ].map((label, i) => (
                <th
                  key={i}
                  className="whitespace-nowrap px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageItems.map((r, i) => (
              <tr key={r.version} className="border-t align-top">
                <td className="whitespace-nowrap px-4 py-2.5 text-gray-700">
                  <span className="font-medium text-gray-900">{r.version}</span>
                  {current === 1 && i === 0 && (
                    <span className="ml-2 rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                      Mới nhất
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-gray-700">
                  {formatDate(r.publishedAt)}
                </td>
                <td className="px-4 py-2.5 text-gray-700">
                  {r.uploadedBy?.name ?? "—"}
                </td>
                <td className="px-4 py-2.5">
                  <ul className="flex flex-col gap-1">
                    {[...r.files]
                      .sort((a, b) => fileOrder(a) - fileOrder(b))
                      .map((f) => {
                        const busy =
                          downloading?.version === r.version &&
                          downloading.file === f.name;
                        return (
                          <li
                            key={f.name}
                            className="flex items-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                download.mutate({
                                  version: r.version,
                                  file: f.name,
                                })
                              }
                              disabled={download.isPending}
                              title={`Tải ${f.name}`}
                              aria-label={`Tải ${f.name}`}
                              className="rounded p-0.5 text-gray-500 hover:bg-gray-100 hover:text-brand disabled:opacity-40">
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <span
                              className={
                                f.installer ? "text-gray-900" : "text-gray-600"
                              }
                              title={f.name}>
                              {salo2FileLabel(f)}
                            </span>
                            <span className="text-xs text-gray-400">
                              {formatFileSize(f.size)}
                            </span>
                          </li>
                        );
                      })}
                  </ul>
                </td>
                <td className="min-w-[12rem] px-4 py-2.5 text-gray-600">
                  {r.notes ? (
                    <p
                      className="line-clamp-3 whitespace-pre-wrap"
                      title={r.notes}>
                      {r.notes}
                    </p>
                  ) : (
                    "—"
                  )}
                </td>
                {canManage && (
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => confirmRemove(r.version)}
                      disabled={remove.isPending}
                      title={`Gỡ bản ${r.version}`}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40">
                      {removing === r.version ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Gỡ
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={current}
        total={total}
        limit={LIMIT}
        unit="phiên bản"
        size="sm"
        onPageChange={setPage}
      />
    </div>
  );
}
