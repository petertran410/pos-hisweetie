"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Printer } from "lucide-react";
import { printTemplatesApi } from "@/lib/api/print-templates";
import { paperLabel } from "@/lib/utils/paper";

interface PrintTemplate {
  id: number;
  name: string;
  isDefault?: boolean;
  paperSize?: string | null;
}

/**
 * Nút "In" ở footer dòng chi tiết (hóa đơn, đặt hàng). Loại phiếu có 1 mẫu
 * đang bật → bấm là in; nhiều mẫu → "In ▾" mở danh sách mẫu (tên + khổ giấy),
 * bản in ra đúng khổ của mẫu đã chọn. Mẫu tạo ở Cài đặt › Mẫu in.
 */
export function PrintTemplateButton({
  templateFor,
  onPrint,
  disabled,
}: {
  templateFor: string;
  /** undefined = mẫu mặc định */
  onPrint: (templateId?: number) => void;
  disabled?: boolean;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const { data: templates } = useQuery<PrintTemplate[]>({
    queryKey: ["print-templates", templateFor, "active"],
    queryFn: () => printTemplatesApi.getAll({ templateFor, isActive: true }),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const buttonClass =
    "px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-50 transition-colors flex items-center gap-1.5 disabled:opacity-50";

  if ((templates?.length ?? 0) <= 1) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => onPrint(templates?.[0]?.id)}
        className={buttonClass}>
        <Printer className="w-3.5 h-3.5" />
        In
      </button>
    );
  }

  return (
    <div ref={menuRef} className="relative inline-flex">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className={`${buttonClass} ${open ? "border-brand bg-brand-soft" : ""}`}>
        <Printer className="w-3.5 h-3.5" />
        In
        <ChevronDown
          className={`w-3.5 h-3.5 text-gray-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        // Mở lên trên như MoreActionsMenu: footer nằm cuối dòng chi tiết
        <div className="absolute right-0 bottom-full z-30 mb-1 w-64 overflow-hidden rounded-xl border border-gray-200 bg-white py-1.5 shadow-xl">
          <div className="px-3.5 pt-1 pb-1.5 text-xs text-gray-400">
            Chọn mẫu in
          </div>
          {templates!.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setOpen(false);
                onPrint(t.id);
              }}
              className="w-full px-3.5 py-2 text-left transition-colors hover:bg-gray-50">
              <div className="text-sm text-gray-700">
                {t.name}
                {t.isDefault ? (
                  <span className="ml-1.5 text-xs text-gray-400">
                    (Mặc định)
                  </span>
                ) : null}
              </div>
              <div className="text-xs text-gray-500">
                {paperLabel(t.paperSize)}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
