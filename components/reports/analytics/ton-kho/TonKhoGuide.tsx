"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { TonKhoMisa } from "@/lib/api/analytics-ton-kho";
import { formatDate } from "@/lib/utils";
import { NoteBox } from "../mua-hang/MuaHangCommon";

/** Tồn Misa lấy từ đâu + cách đọc bảng (bấm mới mở, để bảng lên cao hơn). */
export function TonKhoGuide({
  misa,
  branches,
}: {
  misa: TonKhoMisa;
  branches: { id: number; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  if (misa.status !== "ok")
    return (
      <div className="mb-3">
        <NoteBox>
          {misa.status === "error"
            ? "Chưa lấy được tồn trên Misa, bảng chỉ có tồn POS. Hãy tải lại sau ít phút."
            : "Chưa có số tồn trên Misa của ngày này, bảng chỉ có tồn POS."}
        </NoteBox>
      </div>
    );
  const posOnly = branches
    .filter((b) => !misa.branches.some((m) => m.id === b.id))
    .map((b) => b.name)
    .join(", ");
  const lines = [
    "Các mã POS dùng chung một Mã Misa được cộng lại thành một dòng đậm để so với Misa; các dòng thụt vào là tồn POS của từng mã.",
    "Chưa đẩy: hàng đã bán trên POS trong 14 ngày gần nhất nhưng chưa đẩy sang Misa. Hóa đơn ghi vào Misa theo ngày đẩy, nên phần này cũng tạo ra lệch.",
    posOnly &&
      `Tổng các kho tính cả ${posOnly}, nơi không có kho trên Misa, nên có thể lệch dù từng kho đều khớp.`,
    "Dấu – là sản phẩm không có gì để so với Misa. Dòng Tổng chỉ cộng lệch của các mã có so, nên không bằng tổng POS trừ tổng Misa.",
    !misa.takenAt &&
      "Số Misa của ngày cũ đã được lưu lại, không đổi theo nếu Misa sửa chứng từ lùi ngày.",
  ].filter(Boolean);
  return (
    <div
      className="mb-3 text-[12.5px]"
      style={{ color: "var(--dt-color-text-secondary)" }}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <b>
          {misa.takenAt
            ? `Tồn Misa lấy lúc ${formatDate(misa.takenAt)}`
            : "Tồn Misa là số đã lưu cuối ngày này"}
        </b>
        <span>Lệch = POS − Misa</span>
        <span style={{ color: "var(--dt-color-sale)" }}>
          Đỏ: POS ít hơn Misa
        </span>
        <span className="text-amber-700">Cam: POS nhiều hơn Misa</span>
        <button
          type="button"
          aria-expanded={open}
          className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
          onClick={() => setOpen((o) => !o)}>
          {open ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
          Cách đọc bảng
        </button>
      </div>
      {open && (
        <ul className="mt-2 pl-5 list-disc space-y-1">
          {lines.map((line) => (
            <li key={String(line)}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
