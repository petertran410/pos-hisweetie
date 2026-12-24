"use client";

import type { ReactNode } from "react";
import type {
  DkCoverItem,
  DkLosses,
  DkPeriod,
  DkStock,
  DkStockAlerts,
  DkStockItem,
} from "@/lib/api/analytics-kinh-doanh";
import { FullMoney, Money } from "@/components/reports/Money";
import { MultiLineChart, SimpleColumns } from "../KdCharts";
import { BarCell, MiniTable } from "../KdUi";
import { formatNumber } from "@/lib/utils";
import { C, fmtDate, full, int, pct, tyTrieu } from "../kdFormat";
import {
  CardGrid,
  DkCard,
  DkSection,
  Growth,
  PeriodHeader,
  growthOf,
} from "./DkUi";

/** Số lượng (đơn vị cơ bản, có thể lẻ). */
const formatQty = (v: number) => formatNumber(v, "en-US", { max: 1 });
const days = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : `${int(v)} ngày`;
const grow = (a: number | null | undefined, b: number | null | undefined) =>
  a === null || a === undefined || b === null || b === undefined
    ? null
    : growthOf(a, b);

/**
 * BC Định Kì › Kho: Tồn kho & xuất nhập, Hao hụt, Cảnh báo kho. Mỗi phần chỉ có khi người
 * xem có quyền của báo cáo gốc (prop undefined = ẩn). Tính trên mọi mặt hàng, không theo
 * bộ lọc sản phẩm.
 */
export function DkStockTab({
  period,
  stock,
  losses,
  alerts,
}: {
  period: DkPeriod;
  stock?: DkStock;
  losses?: DkLosses;
  alerts?: DkStockAlerts;
}) {
  return (
    <div className="space-y-3">
      <PeriodHeader period={period} />
      <div className="text-[12px]" style={{ color: C.muted }}>
        Tab Kho tính trên mọi mặt hàng ở các chi nhánh đang hoạt động, không
        theo bộ lọc sản phẩm. Giá trị theo giá vốn.
      </div>
      {stock && <StockSection data={stock} />}
      {losses && <LossSection data={losses} />}
      {alerts && <AlertSection data={alerts} />}
    </div>
  );
}

function Sub({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div
        className="text-[12.5px] font-semibold mb-1"
        style={{ color: C.primary }}>
        {title}
      </div>
      {children}
    </div>
  );
}

const nameCell = (code: string, name: string | null) => (
  <span className="block truncate max-w-[260px]" title={name ?? code}>
    {name ?? code}
  </span>
);

// ─── Tồn kho & xuất nhập ──────────────────────────────────────────────────────
function StockSection({ data }: { data: DkStock }) {
  const c = data.current;
  const slow = data.slow;
  const typeTotal = data.productTypes.reduce((t, x) => t + x.value, 0);
  const slowValue = slow ? slow.dead.value + slow.overstock.value : null;
  const itemRows = (list: DkStockItem[], cover: boolean) =>
    list.map((x) => [
      x.key,
      nameCell(x.key, x.name),
      formatQty(x.qty),
      full(x.value),
      ...(cover ? [days(x.coverDays)] : []),
    ]);
  return (
    <DkSection id="dk-stock" title="Tồn kho & xuất nhập">
      <div className="space-y-3">
        {c.closing === null && (
          <div className="text-[12.5px]" style={{ color: C.muted }}>
            Chưa có số tồn cho kỳ này: ảnh chụp tồn kho mỗi đêm có từ{" "}
            {fmtDate(data.snapshotStart)}.
          </div>
        )}
        <CardGrid>
          <DkCard
            label="Giá trị tồn kho cuối kỳ"
            value={
              c.closing === null ? (
                "—"
              ) : (
                <Money card v={c.closing} fmt={tyTrieu} />
              )
            }
            previous={grow(c.closing, data.previous.closing)}
            lastYear={grow(c.closing, data.lastYear.closing)}
            sub={
              c.opening === null ? (
                "Đầu kỳ —"
              ) : (
                <>
                  Đầu kỳ {tyTrieu(c.opening)}
                  <FullMoney of={c.opening} fmt={tyTrieu} />
                </>
              )
            }
          />
          <DkCard
            label="Số ngày tồn kho"
            value={days(c.dio)}
            sub={`Kỳ trước ${days(data.previous.dio)} · cùng kỳ ${days(data.lastYear.dio)}`}
          />
          <DkCard
            label="Giá vốn hàng xuất bán"
            value={<Money card v={c.cogs} fmt={tyTrieu} />}
            previous={growthOf(c.cogs, data.previous.cogs)}
            lastYear={growthOf(c.cogs, data.lastYear.cogs)}
          />
          {slow && (
            <DkCard
              label="Hàng chậm bán"
              value={<Money card v={slowValue ?? 0} fmt={tyTrieu} />}
              sub={`${pct(slow.stockValue ? (slowValue ?? 0) / slow.stockValue : null)} giá trị tồn · ${int(slow.dead.count)} mã không bán ${data.rules.deadDays} ngày · ${int(slow.overstock.count)} mã tồn > ${data.rules.overstockDays} ngày`}
            />
          )}
        </CardGrid>

        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Giá trị tồn theo kho">
            <MiniTable
              head={[
                { label: "Kho" },
                { label: "Cuối kỳ", align: "right" },
                { label: "Cuối kỳ trước", align: "right" },
                { label: "So kỳ trước", align: "right" },
              ]}
              rows={data.branches.map((b) => [
                b.key,
                full(b.current),
                b.previous === null ? "—" : full(b.previous),
                <Growth key="g" g={grow(b.current, b.previous)} />,
              ])}
            />
          </Sub>
          <Sub title="Giá trị tồn theo loại hàng (cuối kỳ)">
            <MiniTable
              head={[
                { label: "Loại hàng" },
                { label: "Giá trị", align: "right" },
                { label: "Tỷ trọng", width: "35%" },
              ]}
              rows={data.productTypes.map((x) => [
                x.key,
                full(x.value),
                <BarCell
                  key="s"
                  width={typeTotal ? (x.value / typeTotal) * 100 : 0}
                  text={pct(typeTotal ? x.value / typeTotal : null)}
                  minText={52}
                />,
              ])}
            />
          </Sub>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Xuất nhập theo loại (giá trị)">
            <MiniTable
              head={[
                { label: "Loại" },
                { label: "Nhập kỳ này", align: "right" },
                { label: "Xuất kỳ này", align: "right" },
                { label: "Nhập kỳ trước", align: "right" },
                { label: "Xuất kỳ trước", align: "right" },
              ]}
              rows={data.movements
                .filter(
                  (m) =>
                    m.current.inValue ||
                    m.current.outValue ||
                    m.previous.inValue ||
                    m.previous.outValue,
                )
                .map((m) => [
                  m.label,
                  full(m.current.inValue),
                  full(m.current.outValue),
                  full(m.previous.inValue),
                  full(m.previous.outValue),
                ])}
            />
            <div className="text-[11.5px] mt-1" style={{ color: C.muted }}>
              Theo thẻ kho, chỉ chứng từ còn hiệu lực. Chuyển kho giữa các kho
              không tính (ra vào bằng nhau trên toàn công ty).
            </div>
          </Sub>
          <Sub title="Top 10 danh mục theo giá trị tồn (cuối kỳ)">
            <MiniTable
              head={[
                { label: "Danh mục" },
                { label: "Giá trị", align: "right" },
              ]}
              rows={data.categories.map((x) => [x.key, full(x.value)])}
            />
          </Sub>
        </div>

        <Sub title="Giá trị tồn kho cuối mỗi mốc">
          <SimpleColumns
            rows={data.trend
              .filter((t) => t.value !== null)
              .map((t) => ({ name: t.label, value: t.value ?? 0 }))}
            format={tyTrieu}
            height={220}
          />
        </Sub>

        {slow && (
          <div className="grid gap-3 lg:grid-cols-2">
            <Sub
              title={
                <>
                  Tồn đọng — không bán {data.rules.deadDays} ngày (
                  {int(slow.dead.count)} mã, {tyTrieu(slow.dead.value)})
                  <FullMoney of={slow.dead.value} fmt={tyTrieu} />
                </>
              }>
              <MiniTable
                head={[
                  { label: "Mã" },
                  { label: "Sản phẩm" },
                  { label: "Tồn", align: "right" },
                  { label: "Giá trị", align: "right" },
                ]}
                rows={itemRows(slow.dead.top, false)}
              />
            </Sub>
            <Sub
              title={
                <>
                  Tồn nhiều — đủ bán &gt; {data.rules.overstockDays} ngày (
                  {int(slow.overstock.count)} mã,{" "}
                  {tyTrieu(slow.overstock.value)})
                  <FullMoney of={slow.overstock.value} fmt={tyTrieu} />
                </>
              }>
              <MiniTable
                head={[
                  { label: "Mã" },
                  { label: "Sản phẩm" },
                  { label: "Tồn", align: "right" },
                  { label: "Giá trị", align: "right" },
                  { label: "Đủ bán", align: "right" },
                ]}
                rows={itemRows(slow.overstock.top, true)}
              />
            </Sub>
          </div>
        )}
      </div>
    </DkSection>
  );
}

// ─── Hao hụt ─────────────────────────────────────────────────────────────────
function LossSection({ data }: { data: DkLosses }) {
  const c = data.current;
  return (
    <DkSection id="dk-loss" title="Hao hụt">
      <div className="space-y-3">
        <CardGrid>
          <DkCard
            label="Hao hụt (kiểm kho thiếu + huỷ)"
            value={<Money card v={c.loss} fmt={tyTrieu} />}
            previous={growthOf(c.loss, data.previous.loss)}
            lastYear={growthOf(c.loss, data.lastYear.loss)}
          />
          <DkCard
            label="Kiểm kho thiếu"
            value={<Money card v={c.shortage} fmt={tyTrieu} />}
            previous={growthOf(c.shortage, data.previous.shortage)}
            sub={
              <>
                {int(c.audits)} phiếu kiểm · thừa {tyTrieu(c.surplus)}
                <FullMoney of={c.surplus} fmt={tyTrieu} />
              </>
            }
          />
          <DkCard
            label="Hàng huỷ"
            value={<Money card v={c.destroyed} fmt={tyTrieu} />}
            previous={growthOf(c.destroyed, data.previous.destroyed)}
            sub={`${int(c.destructions)} phiếu huỷ`}
          />
        </CardGrid>
        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Hao hụt theo mốc">
            <MultiLineChart
              xKeys={data.trend.map((t) => ({ key: t.key, label: t.label }))}
              points={data.trend.flatMap((t) => [
                { x: t.key, series: "Kiểm kho thiếu", value: t.shortage },
                { x: t.key, series: "Hàng huỷ", value: t.destroyed },
              ])}
              series={["Kiểm kho thiếu", "Hàng huỷ"]}
              metric="amount"
              height={240}
            />
          </Sub>
          <Sub title="Mã thiếu nhiều nhất khi kiểm kho (kỳ này)">
            <MiniTable
              head={[
                { label: "Mã" },
                { label: "Sản phẩm" },
                { label: "SL thiếu", align: "right" },
                { label: "Giá trị", align: "right" },
              ]}
              rows={data.topShortage.map((x) => [
                x.key,
                nameCell(x.key, x.name),
                formatQty(x.qty),
                full(x.value),
              ])}
            />
          </Sub>
        </div>
      </div>
    </DkSection>
  );
}

// ─── Cảnh báo kho ─────────────────────────────────────────────────────────────
function AlertSection({ data }: { data: DkStockAlerts }) {
  const coverRows = (list: DkCoverItem[], withStock: boolean) =>
    list.map((x) => [
      x.key,
      nameCell(x.key, x.name),
      ...(withStock ? [formatQty(x.stock)] : []),
      formatQty(x.dailySales),
      ...(withStock ? [days(x.coverDays)] : []),
    ]);
  return (
    <DkSection id="dk-alert" title="Cảnh báo kho">
      <div className="space-y-3">
        <CardGrid>
          <DkCard
            label="Đã hết hàng (vẫn đang bán)"
            value={
              <span
                style={{ color: data.outOfStock.count > 0 ? C.warn : C.ok }}>
                {int(data.outOfStock.count)} mã
              </span>
            }
            sub={`Tồn ≤ 0, có bán trong ${data.rules.salesWindowDays} ngày`}
          />
          <DkCard
            label={`Sắp hết (dưới ${data.rules.lowCoverDays} ngày bán)`}
            value={`${int(data.lowStock.count)} mã`}
            sub={`Theo bình quân bán ${data.rules.salesWindowDays} ngày gần nhất`}
          />
          <DkCard
            label="Hàng loại B (hiện tại)"
            value={<Money card v={data.damaged.value} fmt={tyTrieu} />}
            sub={
              <>
                {int(data.damaged.sku)} mã · mới trong kỳ{" "}
                {tyTrieu(data.newDamaged.current.value)}
                <FullMoney of={data.newDamaged.current.value} fmt={tyTrieu} />
              </>
            }
            previous={growthOf(
              data.newDamaged.current.value,
              data.newDamaged.previous.value,
            )}
          />
          <DkCard
            label="Hàng cận date (hiện tại)"
            value={<Money card v={data.nearExpiry.value} fmt={tyTrieu} />}
            sub={
              <>
                {int(data.nearExpiry.sku)} mã · khuyến mãi{" "}
                {tyTrieu(data.promo.value)}
                <FullMoney of={data.promo.value} fmt={tyTrieu} />
              </>
            }
          />
          <DkCard
            label="Hàng đang chuyển kho"
            value={<Money card v={data.inTransit.value} fmt={tyTrieu} />}
            sub={`${int(data.inTransit.count)} phiếu chưa nhận`}
          />
        </CardGrid>
        <div className="text-[11.5px]" style={{ color: C.muted }}>
          Thẻ “Hàng loại B”: dòng so kỳ trước là phần hàng loại B phát sinh mới
          trong kỳ.
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Sub title="Đã hết hàng mà vẫn đang bán (bán nhiều nhất trước)">
            <MiniTable
              head={[
                { label: "Mã" },
                { label: "Sản phẩm" },
                { label: "Bán / ngày", align: "right" },
              ]}
              rows={coverRows(data.outOfStock.top, false)}
            />
          </Sub>
          <Sub
            title={`Sắp hết hàng (dưới ${data.rules.lowCoverDays} ngày bán)`}>
            <MiniTable
              head={[
                { label: "Mã" },
                { label: "Sản phẩm" },
                { label: "Tồn", align: "right" },
                { label: "Bán / ngày", align: "right" },
                { label: "Còn", align: "right" },
              ]}
              rows={coverRows(data.lowStock.top, true)}
            />
          </Sub>
        </div>
      </div>
    </DkSection>
  );
}
