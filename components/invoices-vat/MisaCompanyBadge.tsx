import { useMisaCompanies } from "@/lib/hooks/useMisa";
import type { InvoiceVat } from "@/lib/api/invoices";

/** Misa sẽ nhận (hoặc đã nhận) hóa đơn; đỏ khi hóa đơn lẫn hàng của 2 Misa. */
export function MisaCompanyBadge({ invoice }: { invoice: InvoiceVat }) {
  const { data: companies = [] } = useMisaCompanies();
  const target = invoice.misaTarget;
  if (target === undefined) return <>-</>;
  if (target === null) {
    return (
      <span
        className="px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700 whitespace-nowrap"
        title="Hóa đơn có hàng của cả 2 Misa nên không đẩy được">
        Lẫn 2 Misa
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700 whitespace-nowrap">
      {companies.find((c) => c.id === target)?.name ?? `Misa ${target}`}
    </span>
  );
}
