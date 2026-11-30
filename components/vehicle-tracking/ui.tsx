"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { toneClass, type Tone } from "@/lib/vehicle-tracking/format";

/** Thời điểm hiện tại, tự cập nhật (nhãn "x phút trước", chip trễ) */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function Chip({ tone, children, title }: { tone: Tone; children: React.ReactNode; title?: string }) {
  return (
    <span className={`${toneClass(tone)} whitespace-nowrap`} title={title}>
      <i />
      {children}
    </span>
  );
}

export function Empty({ text, className = "" }: { text: React.ReactNode; className?: string }) {
  return (
    <div className={`py-8 text-center text-sm ${className}`} style={{ color: "var(--dt-text-muted)" }}>
      {text}
    </div>
  );
}

/** Lỗi gọi API gọn (backend chưa sẵn 404 / lỗi 500 không làm vỡ trang) */
export function ErrorNote({ error, what }: { error: unknown; what: string }) {
  const status = (error as { status?: number } | null)?.status;
  const msg =
    status === 404
      ? "máy chủ chưa có chức năng này (404)"
      : status === 403
        ? "bạn không có quyền"
        : (error as Error)?.message || "có lỗi xảy ra";
  return (
    <div
      className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-[13px]"
      style={{ background: "rgba(192, 57, 43, 0.08)", color: "var(--dt-error)" }}
      role="alert">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        Không tải được {what}: {msg}.
      </span>
    </div>
  );
}
