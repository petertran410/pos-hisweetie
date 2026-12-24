"use client";

import type { IssueType, KhoVanDelivery } from "@/lib/api/khoVan";
import { FullMoney, Money } from "@/components/reports/Money";
import {
  Card,
  Grid,
  HBars,
  Kpi,
  KpiGrid,
  MiniTable,
  Note,
  SlipFilterNote,
  Toned,
  VBars,
  fmtDuration,
  fmtInt,
  fmtMoney,
  fmtPct,
  toneOf,
} from "./ui";

const LABEL: Record<string, string> = {
  lt1h: "< 1h",
  "1h-2h": "1–2h",
  "2h-4h": "2–4h",
  "4h-8h": "4–8h",
  "8h-24h": "8–24h",
  gt24h: "> 1 ngày",
  before: "Trước khi xe đến",
  lt30m: "Trong 30′",
  "30m-2h": "30′ – 2h",
  gt2h: "Sau 2h",
};

const PAYMENT: Record<string, string> = { transfer: "Chuyển khoản", cash: "Tiền mặt" };

/** Trang Giao hàng: phiếu giao (giao thành công), chuyến GPS, bảng điểm lái xe (người tạo phiếu loading). */
export function DeliveryPanel({
  data,
  slipLabel,
  onOpenIssue,
}: {
  data: KhoVanDelivery;
  slipLabel: string | null;
  onOpenIssue: (t: IssueType) => void;
}) {
  const { flow, trips, costs } = data;
  const sva = data.slipVsArrive;
  const svaTotal = sva.reduce((s, b) => s + b.n, 0);
  return (
    <div className="space-y-4">
      <SlipFilterNote label={slipLabel} />
      <KpiGrid>
        <Kpi label="Phiếu giao hàng" value={fmtInt(costs.slips)} note={`${fmtInt(costs.cancelled)} phiếu huỷ`} />
        {slipLabel ? (
          <Kpi label="Hoá đơn giao thành công" value={fmtInt(flow.withDelivery)} note={`trong ${fmtInt(flow.total)} hoá đơn đã chọn`} />
        ) : (
          <Kpi
            label="Hoá đơn giao thành công"
            value={fmtPct(flow.withDelivery, flow.total)}
            note={`${fmtInt(flow.withDelivery)} / ${fmtInt(flow.total)} hoá đơn`}
            tone={toneOf(flow.withDelivery, flow.total, 0.97, 0.9)}
          />
        )}
        <Kpi label="Loading → phiếu giao" value={fmtDuration(flow.minutes.loadingToDelivery)} note="Trung vị" />
        <Kpi label="Điểm đã đến" value={fmtPct(trips.arrived, trips.stops)} note={`${fmtInt(trips.arrived)} / ${fmtInt(trips.stops)} điểm (GPS)`} />
        <Kpi
          label="Đến điểm đúng giờ (±15′)"
          value={fmtPct(trips.onTime, trips.timed)}
          note={`${fmtInt(trips.onTime)} / ${fmtInt(trips.timed)} điểm`}
          tone={toneOf(trips.onTime, trips.timed, 0.85, 0.6)}
        />
        <Kpi label="Lên xe chưa giao > 24 giờ" value={fmtInt(flow.onTruck)} note="Giao không thành công?" tone={flow.onTruck ? "bad" : "good"} />
      </KpiGrid>

      <Grid>
        <Card
          title="Loading → phiếu giao"
          sub="Số hoá đơn theo thời gian từ lúc lên xe tới phiếu giao."
          action={
            <button type="button" onClick={() => onOpenIssue("on_truck")} className="text-xs font-medium text-brand hover:underline">
              Chưa có phiếu giao →
            </button>
          }>
          <VBars label="Phân bố thời gian từ loading tới phiếu giao" rows={data.loadingToDelivery.map((b) => ({ label: LABEL[b.key], n: b.n }))} />
        </Card>
        <Card title="Phiếu giao lập lúc nào so với lúc xe đến điểm" sub="Theo GPS. Lập trong 30′ sau khi xe đến là đúng quy trình; lập muộn là lập dồn.">
          <HBars
            color="bg-brand"
            rows={sva.map((b) => ({ label: LABEL[b.key], n: b.n, value: `${fmtInt(b.n)} · ${fmtPct(b.n, svaTotal)}` }))}
          />
        </Card>
      </Grid>

      <Card title="Bảng điểm lái xe" sub="Lái xe = người tạo phiếu loading của chuyến. Chuyến GPS có từ 29/11/2026.">
        <MiniTable
          caption="Bảng điểm lái xe theo chuyến GPS"
          leftCols={2}
          head={["Lái xe", "Chi nhánh", "Chuyến", "Xe đã chạy", "Điểm", "Đã đến", "Đúng giờ ±15′", "Trễ ≥ 30′", "Sai tuyến", "Xuất bến đúng giờ"]}
          rows={data.drivers.map((d) => [
            d.name,
            d.branch,
            fmtInt(d.trips),
            fmtInt(d.vehicles),
            fmtInt(d.stops),
            <Toned key="a" tone={toneOf(d.arrived, d.stops, 0.8, 0.6)}>
              {fmtInt(d.arrived)}
            </Toned>,
            <Toned key="o" tone={toneOf(d.onTime, d.timed, 0.7, 0.55)}>
              {fmtInt(d.onTime)} · {fmtPct(d.onTime, d.timed)}
            </Toned>,
            fmtInt(d.delay30),
            fmtInt(d.offRoute),
            d.departed ? (
              <Toned key="p" tone={toneOf(d.departOnTime, d.departed, 0.9, 0.7)}>
                {d.departOnTime}/{d.departed}
              </Toned>
            ) : (
              "—"
            ),
          ])}
        />
      </Card>

      {/* Khung chi phí rộng hơn: 4 cột tiền có thêm dòng số đầy đủ. */}
      <div className="grid gap-4 xl:grid-cols-[minmax(540px,1.6fr)_minmax(0,1fr)]">
        <Card title="Chi phí trên phiếu giao theo chi nhánh">
          <MiniTable
            caption="Chi phí trên phiếu giao theo chi nhánh"
            head={["Chi nhánh", "Phiếu", "Gửi bến", "Grab", "Cước gửi", "Tiền mặt"]}
            rows={data.costsByBranch.map((b) => [
              b.branch,
              fmtInt(b.slips),
              <Money key="feeGuiBen" v={b.feeGuiBen} fmt={fmtMoney} locale="vi-VN" />,
              <Money key="feeGrab" v={b.feeGrab} fmt={fmtMoney} locale="vi-VN" />,
              <Money key="cuocGuiHang" v={b.cuocGuiHang} fmt={fmtMoney} locale="vi-VN" />,
              <Money key="cash" v={b.cash} fmt={fmtMoney} locale="vi-VN" />,
            ])}
          />
        </Card>
        <Card
          title="Thanh toán khi giao"
          action={
            <button type="button" onClick={() => onOpenIssue("package_mismatch")} className="text-xs font-medium text-brand hover:underline">
              Lệch số kiện ({fmtInt(data.packageMismatch.mismatch)}) →
            </button>
          }>
          <HBars
            rows={data.payments.map((p) => ({ label: PAYMENT[p.method] ?? p.method, n: p.slips, value: `${fmtInt(p.slips)} phiếu` }))}
          />
          {costs.cash > 0 && (
            <Note>
              Tiền mặt thu {fmtMoney(costs.cash)} trên {fmtInt(costs.cashSlips)} phiếu — cần đối soát nộp quỹ.
              <FullMoney of={costs.cash} fmt={fmtMoney} locale="vi-VN" />
            </Note>
          )}
        </Card>
      </div>
    </div>
  );
}
