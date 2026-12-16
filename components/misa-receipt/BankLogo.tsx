"use client";

import { useState } from "react";
import { Landmark } from "lucide-react";

/** Tên ngân hàng (SePay / POS) → mã ngân hàng VietQR, dùng lấy logo. */
const BANK_CODES: Record<string, string> = {
  vietcombank: "VCB",
  vcb: "VCB",
  vietinbank: "ICB",
  icb: "ICB",
  bidv: "BIDV",
  acb: "ACB",
  techcombank: "TCB",
  tcb: "TCB",
  mbbank: "MB",
  mb: "MB",
  agribank: "VBA",
  sacombank: "STB",
  vpbank: "VPB",
  tpbank: "TPB",
  vib: "VIB",
  hdbank: "HDB",
  shb: "SHB",
  ocb: "OCB",
  msb: "MSB",
  seabank: "SEAB",
  eximbank: "EIB",
  lpbank: "LPB",
};

const bankCode = (bankName: string | null | undefined) =>
  BANK_CODES[(bankName ?? "").toLowerCase().replace(/[\s_-]/g, "")];

/** Logo ngân hàng (ảnh VietQR); không nhận ra / lỗi tải → biểu tượng ngân hàng chung. */
export function BankLogo({
  bankName,
  className = "h-5 w-12",
}: {
  bankName: string | null | undefined;
  className?: string;
}) {
  const code = bankCode(bankName);
  const [failed, setFailed] = useState(false);
  if (!code || failed)
    return (
      <span
        className={`inline-flex items-center justify-center flex-shrink-0 text-gray-400 ${className}`}>
        <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://cdn.vietqr.io/img/${code}.png`}
      alt={bankName ?? code}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-contain flex-shrink-0 ${className}`}
    />
  );
}
