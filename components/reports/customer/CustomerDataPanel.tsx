"use client";

import { useMemo, useState } from "react";
import { Loader2, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import {
  useCustomerPreview,
  useCustomerInvoices,
  useCustomerSaleInvoices,
  useCustomerShippingInvoices,
  useCustomerProducts,
  useCustomerDebtCustomers,
  useCustomerDebtDocuments,
} from "@/lib/hooks/useReports";
import { ExportMenu } from "@/components/reports/ExportMenu";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import {
  customerReportApi,
  CustomerReportFilters,
  CustomerViewType,
  CustomerChartRow,
  CustomerProductRow,
} from "@/lib/api/reports";
import { formatCurrency, formatDate } from "@/lib/utils";
import { CodeLink } from "@/components/shared/CodeLink";
import { CustomerSearchInput } from "./CustomerSearchInput";

interface Props {
  filters: CustomerReportFilters;
  viewType: CustomerViewType;
}

const VIEW_TITLE: Record<CustomerViewType, string> = {
  CustomerBySale: "Bán hàng theo khách",
  CustomerByProfit: "Lợi nhuận theo khách",
  CustomerDebt: "Công nợ theo khách",
  CustomerByProduct: "Hàng bán theo khách",
  CustomerShipping: "Phí ship theo khách",
};

export function CustomerDataPanel({ filters, viewType }: Props) {
  if (viewType === "CustomerDebt") {
    return <CustomerDebtPanel filters={filters} />;
  }
  if (viewType === "CustomerByProduct") {
    return <CustomerProductPanel filters={filters} />;
  }
  return <CustomerSummaryPanel filters={filters} viewType={viewType} />;
}

// ════════════════════════════════════════════════════════════════════════════
// Sale / Profit / Product: Lv1 bảng tổng hợp theo KH → Lv2 dòng hóa đơn
// ════════════════════════════════════════════════════════════════════════════
function CustomerSummaryPanel({
  filters,
  viewType,
}: {
  filters: CustomerReportFilters;
  viewType: CustomerViewType;
}) {
  const { data, isLoading, isError, refetch } = useCustomerPreview(filters);
  const { canExport } = useReportAccess();
  const [drill, setDrill] = useState<{
    title: string;
    code: string;
    customerId?: number | null;
  } | null>(null);

  const rows = useMemo(() => data?.data || [], [data]);
  const summary = data?.summary;
  const isProfit = viewType === "CustomerByProfit";
  const isSale = viewType === "CustomerBySale";
  const isShipping = viewType === "CustomerShipping";

  const handleExportOverview = async () => {
    try {
      await customerReportApi.exportExcel(filters);
      toast.success("Xuất file thành công");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Xuất file thất bại");
    }
  };

  const handleExportDetail = async () => {
    try {
      // View "Bán hàng theo khách" xuất theo hóa đơn (khớp doanh thu thuần);
      // view "Phí ship" xuất hóa đơn + phí ship; các view còn lại giữ nguyên
      // xuất theo dòng sản phẩm.
      if (isSale) {
        await customerReportApi.exportSaleDetail(filters);
      } else if (isShipping) {
        await customerReportApi.exportShippingDetail(filters);
      } else {
        await customerReportApi.exportDetail(filters);
      }
      toast.success("Xuất file thành công");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Xuất file thất bại");
    }
  };

  if (drill) {
    if (isShipping) {
      return (
        <CustomerShippingInvoiceDrilldown
          filters={filters}
          title={drill.title}
          code={drill.code}
          customerId={drill.customerId}
          onBack={() => setDrill(null)}
        />
      );
    }
    return isSale ? (
      <CustomerSaleInvoiceDrilldown
        filters={filters}
        title={drill.title}
        code={drill.code}
        customerId={drill.customerId}
        onBack={() => setDrill(null)}
      />
    ) : (
      <CustomerInvoiceDrilldown
        filters={filters}
        viewType={viewType}
        title={drill.title}
        code={drill.code}
        customerId={drill.customerId}
        onBack={() => setDrill(null)}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
            {VIEW_TITLE[viewType]}
          </h2>
          {summary && (
            <span className="text-sm text-gray-500 whitespace-nowrap">
              • {summary.totalRows} dòng
            </span>
          )}
          <CustomerSearchInput />
        </div>
        {canExport("khach-hang") && (
          <ExportMenu
            onExportOverview={handleExportOverview}
            onExportDetail={handleExportDetail}
            disabled={rows.length === 0}
          />
        )}
      </div>

      {summary && rows.length > 0 && (
        <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap gap-x-8 gap-y-1 text-sm shrink-0">
          {isShipping ? (
            <>
              <div>
                <span className="text-gray-500">Tiền hàng:</span>{" "}
                <span className="font-semibold text-gray-900">
                  {formatCurrency(summary.totalOrderAmount || 0)}
                </span>
              </div>
              <div>
                <span className="text-gray-500">Phí ship:</span>{" "}
                <span className="font-semibold text-brand-dark">
                  {formatCurrency(summary.totalShippingFee || 0)}
                </span>
              </div>
            </>
          ) : isProfit ? (
            <>
              <div>
                <span className="text-gray-500">Doanh thu:</span>{" "}
                <span className="font-semibold text-gray-900">
                  {formatCurrency(summary.totalRevenue || 0)}
                </span>
              </div>
              <div>
                <span className="text-gray-500">Giá vốn:</span>{" "}
                <span className="font-semibold text-gray-900">
                  {formatCurrency(summary.totalCost || 0)}
                </span>
              </div>
              <div>
                <span className="text-gray-500">Lợi nhuận:</span>{" "}
                <span className="font-semibold text-brand-dark">
                  {formatCurrency(summary.totalValue || 0)}
                </span>
              </div>
            </>
          ) : isSale ? (
            <>
              <div>
                <span className="text-gray-500">Doanh số sau chiết khấu:</span>{" "}
                <span className="font-semibold text-gray-900">
                  {formatCurrency(summary.totalGrossRevenue || 0)}
                </span>
              </div>
              <div>
                <span className="text-gray-500">Hàng trả:</span>{" "}
                <span className="font-semibold text-gray-900">
                  {formatCurrency(summary.totalReturnAmount || 0)}
                </span>
              </div>
              <div>
                <span className="text-gray-500">Doanh thu thuần:</span>{" "}
                <span className="font-semibold text-brand-dark">
                  {formatCurrency(summary.totalNetRevenue ?? summary.totalValue ?? 0)}
                </span>
              </div>
            </>
          ) : (
            <div>
              <span className="text-gray-500">Tổng doanh thu:</span>{" "}
              <span className="font-semibold text-brand-dark">
                {formatCurrency(summary.totalValue || 0)}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có dữ liệu
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Mã KH
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Khách hàng
                </th>
                {isShipping ? (
                  <>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Tiền hàng
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Phí ship
                    </th>
                  </>
                ) : isProfit ? (
                  <>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Doanh thu
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Giá vốn
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Lợi nhuận
                    </th>
                  </>
                ) : isSale ? (
                  <>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Doanh số sau CK
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Hàng trả
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Doanh thu thuần
                    </th>
                  </>
                ) : (
                  <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                    Doanh thu
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row: CustomerChartRow, idx: number) => (
                <tr
                  key={idx}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() =>
                    row.extra1 &&
                    setDrill({
                      title: row.subject,
                      code: row.extra1,
                      customerId: row.customerId,
                    })
                  }>
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    {row.extra1 || ""}
                  </td>
                  <td className="px-3 py-2 text-gray-900">{row.subject}</td>
                  {isShipping ? (
                    <>
                      <td className="px-3 py-2 text-right text-gray-700">
                        {(row.orderAmount || 0).toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-brand-dark">
                        {(row.shippingFee || 0).toLocaleString("vi-VN")}
                      </td>
                    </>
                  ) : isProfit ? (
                    <>
                      <td className="px-3 py-2 text-right text-gray-700">
                        {(row.revenue || 0).toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2 text-right text-gray-700">
                        {(row.totalCost || 0).toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-brand-dark">
                        {(row.profit || 0).toLocaleString("vi-VN")}
                      </td>
                    </>
                  ) : isSale ? (
                    <>
                      <td className="px-3 py-2 text-right text-gray-700">
                        {(row.grossRevenue || 0).toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2 text-right text-gray-700">
                        {(row.returnAmount || 0).toLocaleString("vi-VN")}
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-brand-dark">
                        {(row.netRevenue ?? row.value ?? 0).toLocaleString(
                          "vi-VN",
                        )}
                      </td>
                    </>
                  ) : (
                    <td className="px-3 py-2 text-right font-medium text-brand-dark">
                      {(row.value || 0).toLocaleString("vi-VN")}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// CustomerByProduct: 3 cấp — Lv1 KH → Lv2 Sản phẩm → Lv3 dòng hóa đơn
// ════════════════════════════════════════════════════════════════════════════
function CustomerProductPanel({
  filters,
}: {
  filters: CustomerReportFilters;
}) {
  const { data, isLoading, isError, refetch } = useCustomerPreview(filters);
  const { canExport } = useReportAccess();
  const [customer, setCustomer] = useState<{
    code: string;
    name: string;
    customerId?: number | null;
  } | null>(null);
  const [product, setProduct] = useState<{ code: string; name: string } | null>(
    null,
  );

  const rows = useMemo(() => data?.data || [], [data]);
  const summary = data?.summary;

  const handleExportOverview = async () => {
    try {
      await customerReportApi.exportExcel(filters);
      toast.success("Xuất file thành công");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Xuất file thất bại");
    }
  };

  // Lv3: dòng hóa đơn của SP đó cho KH đó
  if (customer && product) {
    return (
      <CustomerInvoiceDrilldown
        filters={filters}
        viewType="CustomerByProduct"
        title={`${customer.name} · ${product.name}`}
        code={customer.code}
        customerId={customer.customerId}
        productCode={product.code}
        onBack={() => setProduct(null)}
      />
    );
  }

  // Lv2: sản phẩm KH đã mua
  if (customer) {
    return (
      <CustomerProductListPanel
        filters={filters}
        customer={customer}
        onBack={() => setCustomer(null)}
        onSelectProduct={(p) => setProduct(p)}
      />
    );
  }

  // Lv1: bảng khách hàng
  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
            Hàng bán theo khách
          </h2>
          {summary && (
            <span className="text-sm text-gray-500 whitespace-nowrap">
              • {summary.totalRows} dòng
            </span>
          )}
          <CustomerSearchInput />
        </div>
        {canExport("khach-hang") && (
          <ExportMenu
            onExportOverview={handleExportOverview}
            onExportDetail={async () => {
              try {
                await customerReportApi.exportDetail(filters);
                toast.success("Xuất file thành công");
              } catch (err) {
                toast.error(
                  err instanceof Error ? err.message : "Xuất file thất bại",
                );
              }
            }}
            disabled={rows.length === 0}
          />
        )}
      </div>

      {summary && rows.length > 0 && (
        <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap items-center gap-x-8 gap-y-1 text-sm shrink-0">
          <div>
            <span className="text-gray-500">Tổng tiền hàng:</span>{" "}
            <span className="font-semibold text-brand-dark">
              {formatCurrency(summary.totalValue || 0)}
            </span>
          </div>
          <span className="text-xs text-gray-400">
            Tiền hàng theo giá bán từng dòng, chưa trừ chiết khấu toàn hóa đơn →
            có thể cao hơn &quot;Doanh thu thuần&quot; ở báo cáo Bán hàng.
          </span>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có dữ liệu
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Mã KH
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Khách hàng
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Tiền hàng
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row: CustomerChartRow, idx: number) => (
                <tr
                  key={idx}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() =>
                    row.extra1 &&
                    setCustomer({
                      code: row.extra1,
                      name: row.subject,
                      customerId: row.customerId,
                    })
                  }>
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    {row.extra1 || ""}
                  </td>
                  <td className="px-3 py-2 text-gray-900">{row.subject}</td>
                  <td className="px-3 py-2 text-right font-medium text-brand-dark">
                    {(row.value || 0).toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Lv2: sản phẩm 1 KH đã mua ──
function CustomerProductListPanel({
  filters,
  customer,
  onBack,
  onSelectProduct,
}: {
  filters: CustomerReportFilters;
  customer: { code: string; name: string; customerId?: number | null };
  onBack: () => void;
  onSelectProduct: (p: { code: string; name: string }) => void;
}) {
  const [page, setPage] = useState(1);
  const limit = filters.limit ?? 500;

  // Ưu tiên lọc theo customerId (exact) để tránh ILIKE nhầm KH có mã lồng nhau
  // (vd KH003961 vs KH003961.1). Fallback keyword cho KH lẻ (không có id).
  const { data, isLoading, isError, refetch } = useCustomerProducts({
    ...filters,
    ...(customer.customerId != null
      ? { customerId: customer.customerId }
      : { customerKeyword: customer.code }),
    page,
    limit,
  });

  const rows = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / limit) || 1;
  const summary = data?.summary;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center gap-3 shrink-0">
        <button
          onClick={onBack}
          className="flex items-center gap-1 px-2 py-1 text-sm text-gray-600 hover:text-brand hover:bg-gray-50 rounded-lg transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Quay lại
        </button>
        <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
          {customer.name}
        </h2>
        {summary && (
          <span className="text-sm text-gray-500">
            • {summary.totalRows} sản phẩm
          </span>
        )}
      </div>

      {summary && rows.length > 0 && (
        <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap gap-x-8 gap-y-1 text-sm shrink-0">
          <div>
            <span className="text-gray-500">Tổng SL:</span>{" "}
            <span className="font-semibold text-gray-900">
              {summary.totalQuantity.toLocaleString("vi-VN")}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Tổng tiền hàng:</span>{" "}
            <span className="font-semibold text-brand-dark">
              {formatCurrency(summary.totalRevenue)}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có dữ liệu
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Mã SP
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Sản phẩm
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  SL
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Tiền hàng
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row: CustomerProductRow, idx: number) => (
                <tr
                  key={idx}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() =>
                    onSelectProduct({
                      code: row.productCode,
                      name: row.productName,
                    })
                  }>
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    {row.productCode}
                  </td>
                  <td className="px-3 py-2 text-gray-900">{row.productName}</td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {row.quantity.toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-brand-dark">
                    {row.revenue.toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="border-t px-4 py-2 flex items-center justify-between shrink-0">
          <span className="text-sm text-gray-500">
            Trang {page}/{totalPages}
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-3 py-1 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50">
              {"\u2039"}
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50">
              {"\u203a"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Drilldown Lv2 (CustomerBySale): HÓA ĐƠN của 1 KH ──
// Dòng chính là hóa đơn (không phải dòng sản phẩm) để cột "Doanh thu thuần"
// cộng dồn đúng bằng con số ở bảng tổng hợp Lv1.
function CustomerSaleInvoiceDrilldown({
  filters,
  title,
  code,
  customerId,
  onBack,
}: {
  filters: CustomerReportFilters;
  title: string;
  code: string;
  customerId?: number | null;
  onBack: () => void;
}) {
  const [page, setPage] = useState(1);
  const limit = filters.limit ?? 500;
  const { canExport } = useReportAccess();

  // Ưu tiên lọc theo customerId (exact) để tránh ILIKE nhầm KH có mã lồng nhau.
  const drillFilters = {
    ...filters,
    ...(customerId != null ? { customerId } : { customerKeyword: code }),
    page,
    limit,
  };
  const { data, isLoading, isError, refetch } =
    useCustomerSaleInvoices(drillFilters);

  const rows = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / limit) || 1;
  const summary = data?.summary;

  const handleExport = async () => {
    try {
      await customerReportApi.exportSaleDetail(drillFilters);
      toast.success("Xuất file thành công");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Xuất file thất bại");
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-1 px-2 py-1 text-sm text-gray-600 hover:text-brand hover:bg-gray-50 rounded-lg transition-colors">
            <ChevronLeft className="w-4 h-4" />
            Quay lại
          </button>
          <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
            {title}
          </h2>
          {summary && (
            <span className="text-sm text-gray-500">
              • {summary.totalInvoices} hóa đơn
            </span>
          )}
        </div>
        {canExport("khach-hang") && (
          <ExportMenu onExportOverview={handleExport} disabled={!summary} />
        )}
      </div>

      {/* Bậc thang doanh thu — kế toán đối chiếu trực tiếp, không cộng tay */}
      {summary && (
        <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap gap-x-8 gap-y-1 text-sm shrink-0">
          <div>
            <span className="text-gray-500">Doanh số sau chiết khấu:</span>{" "}
            <span className="font-semibold text-gray-900">
              {formatCurrency(summary.grossRevenue)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">(−) Hàng trả:</span>{" "}
            <span className="font-semibold text-gray-900">
              {formatCurrency(summary.returnAmount)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Doanh thu thuần:</span>{" "}
            <span className="font-semibold text-brand-dark">
              {formatCurrency(summary.netRevenue)}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có dữ liệu
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Mã hóa đơn
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Thời gian
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Tiền hàng
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Chiết khấu HĐ
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Doanh số sau CK
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Hàng trả
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Doanh thu thuần
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    <CodeLink entity="invoice" code={row.invoiceCode} />
                  </td>
                  <td className="px-3 py-2 text-gray-600">
                    {formatDate(row.purchaseDate)}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {formatCurrency(row.totalAmount)}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-600">
                    {row.discount ? formatCurrency(row.discount) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {formatCurrency(row.grandTotal)}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-600">
                    {row.returnAmount ? formatCurrency(row.returnAmount) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-brand-dark">
                    {formatCurrency(row.netRevenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="border-t px-4 py-2 flex items-center justify-between shrink-0">
          <span className="text-sm text-gray-500">
            Trang {page}/{totalPages}
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-3 py-1 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50">
              {"\u2039"}
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50">
              {"\u203a"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Drilldown Lv2 (CustomerShipping): HÓA ĐƠN + phí ship của 1 KH ──
function CustomerShippingInvoiceDrilldown({
  filters,
  title,
  code,
  customerId,
  onBack,
}: {
  filters: CustomerReportFilters;
  title: string;
  code: string;
  customerId?: number | null;
  onBack: () => void;
}) {
  const [page, setPage] = useState(1);
  const limit = filters.limit ?? 500;
  const { canExport } = useReportAccess();

  // Ưu tiên lọc theo customerId (exact) để tránh ILIKE nhầm KH có mã lồng nhau.
  const drillFilters = {
    ...filters,
    ...(customerId != null ? { customerId } : { customerKeyword: code }),
    page,
    limit,
  };
  const { data, isLoading, isError, refetch } =
    useCustomerShippingInvoices(drillFilters);

  const rows = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / limit) || 1;
  const summary = data?.summary;

  const handleExport = async () => {
    try {
      await customerReportApi.exportShippingDetail(drillFilters);
      toast.success("Xuất file thành công");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Xuất file thất bại");
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-1 px-2 py-1 text-sm text-gray-600 hover:text-brand hover:bg-gray-50 rounded-lg transition-colors">
            <ChevronLeft className="w-4 h-4" />
            Quay lại
          </button>
          <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
            {title}
          </h2>
          {summary && (
            <span className="text-sm text-gray-500">
              • {summary.totalInvoices} hóa đơn
            </span>
          )}
        </div>
        {canExport("khach-hang") && (
          <ExportMenu onExportOverview={handleExport} disabled={!summary} />
        )}
      </div>

      {summary && (
        <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap gap-x-8 gap-y-1 text-sm shrink-0">
          <div>
            <span className="text-gray-500">Tiền hàng:</span>{" "}
            <span className="font-semibold text-gray-900">
              {formatCurrency(summary.totalAmount)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Phí ship:</span>{" "}
            <span className="font-semibold text-brand-dark">
              {formatCurrency(summary.totalShippingFee)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Tổng sau giảm:</span>{" "}
            <span className="font-semibold text-gray-900">
              {formatCurrency(summary.totalGrandTotal)}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có dữ liệu
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Mã hóa đơn
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Thời gian
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Tiền hàng
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Chiết khấu HĐ
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Phí ship
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Tổng sau giảm
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    <CodeLink entity="invoice" code={row.invoiceCode} />
                  </td>
                  <td className="px-3 py-2 text-gray-600">
                    {formatDate(row.purchaseDate)}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {formatCurrency(row.totalAmount)}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-600">
                    {row.discount ? formatCurrency(row.discount) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-brand-dark">
                    {formatCurrency(row.shippingFee)}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {formatCurrency(row.grandTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="border-t px-4 py-2 flex items-center justify-between shrink-0">
          <span className="text-sm text-gray-500">
            Trang {page}/{totalPages}
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-3 py-1 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50">
              {"\u2039"}
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50">
              {"\u203a"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Drilldown Lv2: dòng hóa đơn của 1 KH ──
function CustomerInvoiceDrilldown({
  filters,
  viewType,
  title,
  code,
  customerId,
  productCode,
  onBack,
}: {
  filters: CustomerReportFilters;
  viewType: CustomerViewType;
  title: string;
  code: string;
  customerId?: number | null;
  productCode?: string;
  onBack: () => void;
}) {
  const [page, setPage] = useState(1);
  const limit = filters.limit ?? 500;
  const isProfit = viewType === "CustomerByProfit";

  // Ưu tiên lọc theo customerId (exact) để tránh ILIKE nhầm KH có mã lồng nhau
  // (vd KH003961 vs KH003961.1). Fallback keyword cho KH lẻ (không có id).
  const { data, isLoading, isError, refetch } = useCustomerInvoices({
    ...filters,
    ...(customerId != null
      ? { customerId }
      : { customerKeyword: code }),
    productKeyword: productCode,
    page,
    limit,
  });

  const rows = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / limit) || 1;
  const summary = data?.summary;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center gap-3 shrink-0">
        <button
          onClick={onBack}
          className="flex items-center gap-1 px-2 py-1 text-sm text-gray-600 hover:text-brand hover:bg-gray-50 rounded-lg transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Quay lại
        </button>
        <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
          {title}
        </h2>
      </div>

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có dữ liệu
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Mã giao dịch
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Thời gian
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Sản phẩm
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  SL
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Đơn giá
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Thành tiền
                </th>
                {isProfit && (
                  <>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Giá vốn
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                      Lợi nhuận
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {summary && page === 1 && (
                <tr className="bg-amber-50 font-semibold">
                  <td className="px-3 py-2 text-gray-800" colSpan={3}>
                    SL dòng: {summary.totalInvoices}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-900">
                    {summary.totalQuantity.toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2" />
                  <td className="px-3 py-2 text-right text-brand-dark">
                    {formatCurrency(summary.totalRevenue)}
                  </td>
                  {isProfit && (
                    <>
                      <td className="px-3 py-2 text-right text-gray-700">
                        {formatCurrency(summary.totalCost)}
                      </td>
                      <td className="px-3 py-2 text-right text-brand-dark">
                        {formatCurrency(summary.totalProfit)}
                      </td>
                    </>
                  )}
                </tr>
              )}
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    <CodeLink entity="invoice" code={row.invoiceCode} />
                  </td>
                  <td className="px-3 py-2 text-gray-600">
                    {formatDate(row.purchaseDate)}
                  </td>
                  <td className="px-3 py-2 text-gray-700">{row.productName}</td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {row.quantity.toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-600">
                    {formatCurrency(row.price)}
                  </td>
                  <td className="px-3 py-2 text-right font-medium">
                    {formatCurrency(row.totalPrice)}
                  </td>
                  {isProfit && (
                    <>
                      <td className="px-3 py-2 text-right text-gray-600">
                        {formatCurrency(row.cost)}
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-brand-dark">
                        {formatCurrency(row.profit)}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="border-t px-4 py-2 flex items-center justify-between shrink-0">
          <span className="text-sm text-gray-500">
            Trang {page}/{totalPages}
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-3 py-1 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50">
              {"\u2039"}
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 text-sm border rounded-lg disabled:opacity-50 hover:bg-gray-50">
              {"\u203a"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Debt: Lv1 nhóm rank → Lv2 danh sách KH → Lv3 chứng từ công nợ
// ════════════════════════════════════════════════════════════════════════════
function CustomerDebtPanel({ filters }: { filters: CustomerReportFilters }) {
  const { data, isLoading, isError, refetch } = useCustomerPreview(filters);
  const { canExport } = useReportAccess();
  const [group, setGroup] = useState<{
    title: string;
    rankStart: number;
    rankEnd: number;
  } | null>(null);

  const rows = useMemo(() => data?.data || [], [data]);
  const summary = data?.summary;

  const handleExportOverview = async () => {
    try {
      await customerReportApi.exportExcel(filters);
      toast.success("Xuất file thành công");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Xuất file thất bại");
    }
  };

  if (group) {
    return (
      <CustomerDebtCustomersPanel
        filters={filters}
        title={group.title}
        rankStart={group.rankStart}
        rankEnd={group.rankEnd}
        onBack={() => setGroup(null)}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
            Công nợ theo khách
          </h2>
          {summary && (
            <span className="text-sm text-gray-500 whitespace-nowrap">
              • {summary.totalRows} khách hàng
            </span>
          )}
          <CustomerSearchInput />
        </div>
        {canExport("khach-hang") && (
          <ExportMenu
            onExportOverview={handleExportOverview}
            onExportDetail={async () => {
              try {
                await customerReportApi.exportDebtDetail(filters);
                toast.success("Xuất file thành công");
              } catch (err) {
                toast.error(
                  err instanceof Error ? err.message : "Xuất file thất bại",
                );
              }
            }}
            disabled={rows.length === 0}
          />
        )}
      </div>

      {summary && rows.length > 0 && (
        <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap gap-x-8 gap-y-1 text-sm shrink-0">
          <div>
            <span className="text-gray-500">Nợ đầu kỳ:</span>{" "}
            <span className="font-semibold text-gray-900">
              {formatCurrency(summary.totalOpening || 0)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Ghi nợ:</span>{" "}
            <span className="font-semibold text-gray-900">
              {formatCurrency(summary.totalDebit || 0)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Ghi có:</span>{" "}
            <span className="font-semibold text-gray-900">
              {formatCurrency(summary.totalCredit || 0)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Nợ cuối kỳ:</span>{" "}
            <span className="font-semibold text-brand-dark">
              {formatCurrency(summary.totalClosing || 0)}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có dữ liệu
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Nhóm khách hàng theo nợ cuối kỳ
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Nợ đầu kỳ
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Ghi nợ
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Ghi có
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Nợ cuối kỳ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row: CustomerChartRow, idx: number) => (
                <tr
                  key={idx}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() =>
                    row.rankStart != null &&
                    row.rankEnd != null &&
                    setGroup({
                      title: row.subject,
                      rankStart: row.rankStart,
                      rankEnd: row.rankEnd,
                    })
                  }>
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    {row.subject}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {(row.opening || 0).toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {(row.debit || 0).toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {(row.credit || 0).toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-brand-dark">
                    {(row.closing || 0).toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Debt Lv2: danh sách KH trong nhóm rank ──
function CustomerDebtCustomersPanel({
  filters,
  title,
  rankStart,
  rankEnd,
  onBack,
}: {
  filters: CustomerReportFilters;
  title: string;
  rankStart: number;
  rankEnd: number;
  onBack: () => void;
}) {
  const { data, isLoading, isError, refetch } = useCustomerDebtCustomers({
    ...filters,
    rankStart,
    rankEnd,
  });
  const [customer, setCustomer] = useState<{
    id: number;
    name: string;
  } | null>(null);

  const rows = data?.data || [];
  const summary = data?.summary;

  if (customer) {
    return (
      <CustomerDebtDocumentsPanel
        filters={filters}
        customerId={customer.id}
        title={customer.name}
        onBack={() => setCustomer(null)}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center gap-3 shrink-0">
        <button
          onClick={onBack}
          className="flex items-center gap-1 px-2 py-1 text-sm text-gray-600 hover:text-brand hover:bg-gray-50 rounded-lg transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Quay lại
        </button>
        <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
          {title}
        </h2>
        {summary && (
          <span className="text-sm text-gray-500">
            • {summary.totalCustomers} khách hàng
          </span>
        )}
      </div>

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có dữ liệu
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Mã KH
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Khách hàng
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Nợ đầu kỳ
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Ghi nợ
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Ghi có
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Nợ cuối kỳ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr
                  key={row.customerId}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() =>
                    setCustomer({
                      id: row.customerId,
                      name: row.customerName,
                    })
                  }>
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    {row.customerCode}
                  </td>
                  <td className="px-3 py-2 text-gray-900">
                    {row.customerName}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {row.openingDebt.toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {row.debit.toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {row.credit.toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-brand-dark">
                    {row.closingDebt.toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Debt Lv3: chi tiết chứng từ công nợ 1 KH ──
function CustomerDebtDocumentsPanel({
  filters,
  customerId,
  title,
  onBack,
}: {
  filters: CustomerReportFilters;
  customerId: number;
  title: string;
  onBack: () => void;
}) {
  const { canExport } = useReportAccess();
  const { data, isLoading, isError, refetch } = useCustomerDebtDocuments({
    ...filters,
    customerId,
  });

  const rows = data?.data || [];
  const summary = data?.summary;

  const handleExport = async () => {
    try {
      await customerReportApi.exportDebtDocuments({ ...filters, customerId });
      toast.success("Xuất file thành công");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Xuất file thất bại");
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white mt-4 mr-4 mb-4 border rounded-xl min-w-0">
      <div className="border-b px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-1 px-2 py-1 text-sm text-gray-600 hover:text-brand hover:bg-gray-50 rounded-lg transition-colors">
            <ChevronLeft className="w-4 h-4" />
            Quay lại
          </button>
          <h2 className="text-base font-semibold text-gray-900 whitespace-nowrap">
            {title}
          </h2>
        </div>
        {canExport("khach-hang") && (
          <ExportMenu onExportOverview={handleExport} disabled={!summary} />
        )}
      </div>

      {summary && (
        <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap gap-x-8 gap-y-1 text-sm shrink-0">
          <div>
            <span className="text-gray-500">Nợ đầu kỳ:</span>{" "}
            <span className="font-semibold text-gray-900">
              {formatCurrency(summary.openingDebt)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Nợ cuối kỳ:</span>{" "}
            <span className="font-semibold text-brand-dark">
              {formatCurrency(summary.closingDebt)}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-sm text-gray-500">
            <span>Không tải được dữ liệu</span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50">
              Thử lại
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            Không có phát sinh công nợ trong kỳ
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-sky-100 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Thời gian
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Mã chứng từ
                </th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                  Loại
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Ghi nợ
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Ghi có
                </th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700 whitespace-nowrap">
                  Dư nợ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {summary && (
                <tr className="bg-amber-50 font-semibold">
                  <td className="px-3 py-2 text-gray-800" colSpan={5}>
                    Dư nợ đầu kỳ
                  </td>
                  <td className="px-3 py-2 text-right text-brand-dark">
                    {formatCurrency(summary.openingDebt)}
                  </td>
                </tr>
              )}
              {rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-3 py-2 text-gray-600">
                    {formatDate(row.date)}
                  </td>
                  <td className="px-3 py-2 font-medium text-brand-dark">
                    {row.code}
                  </td>
                  <td className="px-3 py-2 text-gray-700">{row.type}</td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {row.debit ? formatCurrency(row.debit) : ""}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {row.credit ? formatCurrency(row.credit) : ""}
                  </td>
                  <td className="px-3 py-2 text-right font-medium">
                    {formatCurrency(row.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
