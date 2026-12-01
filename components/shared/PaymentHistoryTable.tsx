import { formatCurrency } from "@/lib/utils";
import Link from "next/link";

export interface PaymentHistoryRow {
  code: string;
  paymentDate: string;
  amount: number;
  paymentMethod?: string | null;
  /** 2 = đã hủy */
  status: number;
  /** Phiếu chuyển tạm ứng từ đơn đặt hàng sang hóa đơn */
  isTTTUHD?: boolean;
  isSourceLinked?: boolean;
  /** Cấn trừ nợ */
  isCTN?: boolean;
}

const METHOD_LABELS: Record<string, string> = {
  cash: "Tiền mặt",
  transfer: "Chuyển khoản",
  ewallet: "Ví điện tử",
  card: "Thẻ",
  point: "Điểm",
  voucher: "Voucher",
};

/** Bảng ở tab "Lịch sử thanh toán" của hóa đơn và đơn đặt hàng. */
export function PaymentHistoryTable({ rows }: { rows: PaymentHistoryRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-gray-50">
            <th className="px-4 py-3 text-left text-sm font-medium">
              Mã phiếu
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              Thời gian
            </th>
            <th className="px-4 py-3 text-right text-sm font-medium">
              Số tiền
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              Phương thức
            </th>
            <th className="px-4 py-3 text-center text-sm font-medium">
              Trạng thái
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b hover:bg-gray-50">
              <td className="px-4 py-3">
                <div className="flex items-center gap-1">
                  <Link
                    className="text-brand hover:underline cursor-pointer"
                    href={`/tai-chinh/so-quy?Code=${row.code}`}
                    target="_blank"
                    rel="noopener noreferrer">
                    {row.code}
                  </Link>
                  {row.isTTTUHD && (
                    <span className="text-xs text-gray-400 italic">
                      {row.isSourceLinked ? "" : "(Chuyển tạm ứng)"}
                    </span>
                  )}
                </div>
              </td>
              <td className="px-4 py-3 text-sm">
                {new Date(row.paymentDate).toLocaleString("vi-VN")}
              </td>
              <td className="px-4 py-3 text-sm text-right font-medium text-green-600">
                {formatCurrency(row.amount)}
              </td>
              <td className="px-4 py-3 text-sm">
                {row.paymentMethod
                  ? METHOD_LABELS[row.paymentMethod] || row.paymentMethod
                  : "-"}
              </td>
              <td className="px-4 py-3 text-center">
                {row.status === 2 ? (
                  <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-medium">
                    Đã hủy
                  </span>
                ) : row.isCTN ? (
                  <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded text-xs font-medium">
                    Cấn trừ nợ
                  </span>
                ) : (
                  <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">
                    Đã thanh toán
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
