import { AlertTriangle } from "lucide-react";
import { useMisaMixedCheck } from "@/lib/hooks/useMisa";
import type { MisaCheckLine } from "@/lib/utils/misa-company";

const MAX_CODES = 6;

const codeList = (codes: string[]) =>
  codes.length > MAX_CODES
    ? `${codes.slice(0, MAX_CODES).join(", ")} và ${codes.length - MAX_CODES} mã khác`
    : codes.join(", ");

/** Dải cảnh báo khi đơn / hóa đơn / phiếu chuyển có cả hàng Misa 1 lẫn Misa 2. */
export function MisaMixedWarning({
  lines,
  className = "",
}: {
  lines: MisaCheckLine[];
  className?: string;
}) {
  const { findMixed, companyName } = useMisaMixedCheck();
  const mixed = findMixed(lines);
  if (!mixed) return null;

  return (
    <div
      className={`rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700 ${className}`}>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Lẫn hàng của 2 Misa, sẽ không đẩy Misa được</span>
      </div>
      <div className="mt-1 space-y-0.5 pl-6 text-xs">
        {([1, 2] as const).map((id) => (
          <div key={id}>
            <span className="font-medium">{companyName(id)}:</span>{" "}
            {codeList(mixed[id])}
          </div>
        ))}
      </div>
    </div>
  );
}
