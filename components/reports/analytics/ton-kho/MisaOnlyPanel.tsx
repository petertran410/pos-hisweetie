"use client";

import { useMemo } from "react";
import type { MisaOnlyRow, TonKhoMisa } from "@/lib/api/analytics-ton-kho";
import { usePageSize } from "@/lib/hooks/usePageSize";
import { PagedTable, type KeToanColumn } from "../ke-toan/KeToanShared";
import { Panel } from "../shared/AnalyticsCharts";
import { misaQty } from "./tonKhoFormat";

/** Mã còn tồn trên Misa nhưng chưa gắn với sản phẩm POS nào (không theo bộ lọc sản phẩm). */
export function MisaOnlyPanel({ misa }: { misa: TonKhoMisa }) {
  const [limit, setLimit] = usePageSize("tonKhoChiCoMisaPageSize");
  const columns = useMemo<KeToanColumn<MisaOnlyRow>[]>(
    () => [
      { key: "misaCode", label: "Mã Misa", sortable: true },
      { key: "name", label: "Tên hàng", sortable: true },
      { key: "unit", label: "ĐVT", sortable: true },
      ...misa.branches.map((b): KeToanColumn<MisaOnlyRow> => ({
        key: `misa-${b.id}`,
        label: `Tồn Misa ${b.name}`,
        align: "right",
        value: (r) => r.stock[b.id],
        format: misaQty,
        sortable: true,
      })),
    ],
    [misa.branches],
  );
  if (!misa.unlinked.length) return null;
  return (
    <Panel
      title="Mã chỉ có trên Misa"
      subtitle="Còn tồn trên Misa nhưng chưa sản phẩm POS nào ghi Mã Misa này, nên không so được. Danh sách không theo bộ lọc sản phẩm ở trên.">
      <PagedTable
        columns={columns}
        rows={misa.unlinked}
        rowKey={(r) => r.misaCode}
        pageSize={limit}
        onPageSizeChange={setLimit}
        unit="mã"
      />
    </Panel>
  );
}
