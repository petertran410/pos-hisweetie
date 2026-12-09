"use client";

import type { IssueType, KhoVanLoading } from "@/lib/api/khoVan";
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
  MODE_LABEL,
  fmtDuration,
  fmtInt,
  fmtPct,
  toneOf,
} from "./ui";

/** Trang Loading: 1 phiếu loading = 1 chuyến xe. */
export function LoadingPanel({
  data,
  slipLabel,
  onOpenIssue,
}: {
  data: KhoVanLoading;
  slipLabel: string | null;
  onOpenIssue: (t: IssueType) => void;
}) {
  const { totals, trips, flow } = data;
  return (
    <div className="space-y-4">
      <SlipFilterNote label={slipLabel} />
      <KpiGrid>
        <Kpi label="Phiếu loading (chuyến)" value={fmtInt(totals.slips)} note={`${fmtInt(totals.cancelled)} phiếu huỷ`} />
        <Kpi label="Xe chạy" value={fmtInt(totals.vehicles)} note={`${fmtInt(totals.withVehicle)} phiếu có ghi xe`} />
        <Kpi label="Hoá đơn / chuyến" value={totals.avgInvoices?.toLocaleString("vi-VN") ?? "—"} note={`${fmtInt(flow.withLoading)} hoá đơn lên xe`} />
        <Kpi label="Điểm dừng / chuyến" value={data.stopsPerTrip?.toLocaleString("vi-VN") ?? "—"} note={`${fmtInt(trips.trips)} chuyến GPS`} />
        <Kpi label="Thời lượng chuyến" value={fmtDuration(trips.durationMinutes)} note="Xe rời kho → về kho, trung vị" />
        <Kpi
          label="Xuất bến đúng giờ"
          value={fmtPct(trips.departOnTime, trips.departed)}
          note={`${fmtInt(trips.departOnTime)} / ${fmtInt(trips.departed)} chuyến GPS (±15′)`}
          tone={toneOf(trips.departOnTime, trips.departed, 0.9, 0.7)}
        />
      </KpiGrid>

      <Grid>
        <Card
          title="Có phiếu loading theo kênh giao"
          sub="Giao tận nơi bằng xe công ty phải có loading; Grab, xe khách, khách tự lấy thì không."
          action={
            <button type="button" onClick={() => onOpenIssue("direct_no_loading")} className="text-xs font-medium text-brand hover:underline">
              Tận nơi thiếu loading →
            </button>
          }>
          <HBars
            color="bg-brand"
            max={1}
            rows={data.byMode.map((m) => ({
              label: MODE_LABEL[m.mode],
              n: m.total ? m.withLoading / m.total : 0,
              value: `${fmtInt(m.withLoading)} / ${fmtInt(m.total)} · ${fmtPct(m.withLoading, m.total)}`,
            }))}
          />
          <Note>Hoá đơn đã có phiếu đóng nhưng chưa lên xe: {fmtInt(flow.dongNoLoading)}.</Note>
        </Card>
        <Card title="Chất lượng phiếu">
          <HBars
            max={1}
            rows={[
              { label: "Có ảnh", n: totals.slips ? totals.withImages / totals.slips : 0, value: `${fmtInt(totals.withImages)} · ${fmtPct(totals.withImages, totals.slips)}` },
              { label: "Có ghi xe", n: totals.slips ? totals.withVehicle / totals.slips : 0, value: `${fmtInt(totals.withVehicle)} · ${fmtPct(totals.withVehicle, totals.slips)}` },
              { label: "Bị huỷ", n: totals.slips ? totals.cancelled / totals.slips : 0, value: fmtInt(totals.cancelled) },
            ]}
          />
          <Note>Phiếu lập trước 29/11/2026 chưa bắt buộc chọn xe.</Note>
        </Card>
      </Grid>

      <Grid>
        <Card title="Phiếu loading theo giờ" sub="Giờ lập phiếu (giờ Việt Nam).">
          <VBars label="Số phiếu loading theo giờ trong ngày" color="bg-brand-mid" rows={data.byHour.map((h) => ({ label: `${h.hour}h`, n: h.n }))} />
        </Card>
        <Card title="Theo xe" sub="Chuyến GPS có từ 29/11/2026.">
          <MiniTable
            caption="Phiếu loading và chuyến GPS theo xe"
            leftCols={2}
            head={["Xe", "Chi nhánh", "Chuyến", "Hoá đơn", "Kiện TB", "Xuất bến đúng giờ"]}
            rows={data.byVehicle.map((v) => [
              v.label,
              v.branch,
              fmtInt(v.slips),
              fmtInt(v.invoices),
              v.avgPackages ?? "—",
              v.departed ? (
                <Toned key="d" tone={toneOf(v.departOnTime, v.departed, 0.9, 0.7)}>
                  {v.departOnTime}/{v.departed}
                </Toned>
              ) : (
                "—"
              ),
            ])}
          />
        </Card>
      </Grid>
    </div>
  );
}
