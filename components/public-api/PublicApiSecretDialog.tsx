"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Eye, EyeOff, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import type { PublicApiClientWithSecret } from "@/lib/types/public-api";

export function copyText(value: string, label: string) {
  navigator.clipboard
    .writeText(value)
    .then(() => toast.success(`Đã sao chép ${label}`))
    .catch(() => toast.error("Không thể sao chép. Hãy sao chép thủ công."));
}

export function CredentialField({
  label,
  value,
  secret = false,
}: {
  label?: string;
  value: string;
  secret?: boolean;
}) {
  const [visible, setVisible] = useState(!secret);
  const shown = visible ? value : "•".repeat(Math.min(value.length, 36));
  return (
    <div>
      {label && (
        <label className="block text-sm font-medium text-gray-700 mb-1">
          {label}
        </label>
      )}
      <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5">
        <code className="min-w-0 flex-1 break-all px-1 text-sm text-gray-900">
          {shown}
        </code>
        {secret && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="p-1.5 rounded hover:bg-gray-200 text-gray-600"
            aria-label={visible ? "Ẩn secret" : "Hiện secret"}>
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
        <button
          type="button"
          onClick={() => copyText(value, label || "Client ID")}
          className="p-1.5 rounded hover:bg-gray-200 text-gray-600"
          aria-label={`Sao chép ${label || "Client ID"}`}>
          <Copy className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/** Secret thô chỉ nằm trong state của dialog; đóng là mất, chỉ có thể cấp mới. */
export function PublicApiSecretDialog({
  value,
  onClose,
}: {
  value: PublicApiClientWithSecret;
  onClose: () => void;
}) {
  return createPortal(
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div
        className="bg-white rounded-lg w-full max-w-2xl max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-brand" />
            Lưu Client Secret ngay
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
            aria-label="Đóng">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-5 space-y-4">
          <p className="text-sm text-gray-600">
            Secret chỉ hiển thị một lần. Đóng cửa sổ này thì không thể xem lại,
            chỉ có thể cấp secret mới.
          </p>
          <CredentialField label="Client ID" value={value.clientId} />
          <CredentialField label="Client Secret" value={value.clientSecret} secret />
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t">
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium">
            Tôi đã lưu an toàn
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
