"use client";

import { useState } from "react";
import { Download, History } from "lucide-react";
import { TablePagination, paginate } from "@/components/shared/TablePagination";
import { formatDate } from "@/lib/utils";
import { useDownloadSaloFile } from "@/lib/hooks/useSaloReleases";
import type { SaloRelease } from "@/lib/types/salo-releases";
import { formatFileSize, saloBuildNote } from "./saloFormat";

const LIMIT = 10;

/** Các phiên bản đã phát hành (mới nhất trước); tải lại được bản cũ khi cần quay về. */
export function SaloReleasesTable({ releases }: { releases: SaloRelease[] }) {
  const download = useDownloadSaloFile();
  const [page, setPage] = useState(1);
  const { pageItems, total, page: current } = paginate(releases, page, LIMIT);

  return (
    <div className="max-w-2xl rounded-lg border bg-white">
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
                "Dung lượng",
                "Người tải lên",
                "",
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
              <tr key={r.build} className="border-t">
                <td className="px-4 py-2.5 text-gray-700">
                  <span className="font-medium text-gray-900">{r.version}</span>
                  {saloBuildNote(r) && (
                    <span className="text-gray-500"> {saloBuildNote(r)}</span>
                  )}
                  {current === 1 && i === 0 && (
                    <span className="ml-2 rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                      Mới nhất
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-gray-700">
                  {formatDate(r.publishedAt)}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-gray-700">
                  {formatFileSize(r.dmg.length)}
                </td>
                <td className="px-4 py-2.5 text-gray-700">
                  {r.uploadedBy?.name ?? "—"}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => download.mutate(r.dmg.file)}
                    disabled={download.isPending}
                    title={`Tải ${r.dmg.file}`}
                    className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-brand disabled:opacity-40">
                    <Download className="h-4 w-4" />
                  </button>
                </td>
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
