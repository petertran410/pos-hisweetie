"use client";

import type { IssueType, KhoVanCompliance } from "@/lib/api/khoVan";
import { TIME_NOTE } from "./OverviewPanel";
import { Card, Grid, HBars, Kpi, KpiGrid, MiniTable, Note, Toned, MODE_LABEL, fmtDay, fmtInt, fmtPct, toneOf } from "./ui";

/** Trang Tuân thủ quy trình: thiếu phiếu, sai thứ tự, ảnh minh chứng, phiếu huỷ. */
export function CompliancePanel({ data, onOpenIssue }: { data: KhoVanCompliance; onOpenIssue: (t: IssueType) => void }) {
  const { flow, slips } = data;
  const cancelled = slips.dong.cancelled + slips.loading.cancelled + slips.delivery.cancelled;
  const pctCell = (n: number, d: number, tone?: ReturnType<typeof toneOf>) => (
    <Toned tone={tone ?? "neutral"}>
      {fmtInt(n)} · {fmtPct(n, d)}
    </Toned>
  );
  return (
    <div className="space-y-4">
      <KpiGrid>
        <Kpi label="Hoá đơn được kiểm" value={fmtPct(flow.withDong, flow.total)} note={`${fmtInt(flow.withDong)} / ${fmtInt(flow.total)}`} tone={toneOf(flow.withDong, flow.total, 0.8, 0.3)} />
        <Kpi
          label="Giao tận nơi có loading"
          value={fmtPct(flow.direct - flow.directNoLoading, flow.direct)}
          note={`${fmtInt(flow.direct - flow.directNoLoading)} / ${fmtInt(flow.direct)}`}
          tone={toneOf(flow.direct - flow.directNoLoading, flow.direct, 0.95, 0.7)}
        />
        <Kpi label="Có phiếu giao" value={fmtPct(flow.withDelivery, flow.total)} note={`${fmtInt(flow.withDelivery)} / ${fmtInt(flow.total)}`} tone={toneOf(flow.withDelivery, flow.total, 0.97, 0.9)} />
        <Kpi label="Loading lập trước phiếu đóng" value={fmtInt(flow.loadingBeforeDong)} note={`${fmtPct(flow.loadingBeforeDong, flow.dongAndLoading)} hoá đơn có cả 2 phiếu`} tone={flow.loadingBeforeDong ? "warn" : "good"} />
        <Kpi label="Hoá đơn sửa (HDxxx.01)" value={fmtInt(flow.amended)} note={`${fmtPct(flow.amended, flow.total)} — tính từ hoá đơn gốc`} />
        <Kpi label="Phiếu bị huỷ" value={fmtInt(cancelled)} note={`đóng ${slips.dong.cancelled} · loading ${slips.loading.cancelled} · giao ${slips.delivery.cancelled}`} />
      </KpiGrid>

      <Card title="Theo tuần" sub="Tỉ lệ hoá đơn có từng loại phiếu, theo tuần bắt đầu (thứ Hai).">
        <MiniTable
          caption="Tỉ lệ hoá đơn có từng loại phiếu theo tuần"
          head={["Tuần từ", "Hoá đơn", "Có phiếu đóng", "Có loading", "Có phiếu giao"]}
          rows={data.weekly.map((w) => [
            fmtDay(w.week),
            fmtInt(w.total),
            pctCell(w.withDong, w.total),
            pctCell(w.withLoading, w.total),
            pctCell(w.withDelivery, w.total),
          ])}
        />
      </Card>

      <Grid>
        <Card title="Theo kênh giao" sub="Hoá đơn có từng loại phiếu, chia theo kênh giao ghi trên hoá đơn.">
          <MiniTable
            caption="Hoá đơn có từng loại phiếu theo kênh giao"
            head={["Kênh", "Hoá đơn", "Phiếu đóng", "Loading", "Phiếu giao"]}
            rows={data.byMode.map((m) => [
              MODE_LABEL[m.mode],
              fmtInt(m.total),
              pctCell(m.withDong, m.total),
              pctCell(m.withLoading, m.total, m.mode === "direct" ? toneOf(m.withLoading, m.total, 0.95, 0.7) : undefined),
              pctCell(m.withDelivery, m.total),
            ])}
          />
        </Card>
        <Card
          title="Phiếu lập sai thứ tự theo chi nhánh"
          action={
            <button type="button" onClick={() => onOpenIssue("loading_before_dong")} className="text-xs font-medium text-brand hover:underline">
              Xem hoá đơn →
            </button>
          }>
          <MiniTable
            caption="Phiếu lập sai thứ tự theo chi nhánh"
            head={["Chi nhánh", "Loading trước đóng", "Giao trước loading", "Hoá đơn sửa"]}
            rows={data.orderByBranch.map((b) => [
              b.branch,
              <Toned key="l" tone={b.loadingBeforeDong ? "warn" : "neutral"}>
                {fmtInt(b.loadingBeforeDong)} / {fmtInt(b.dongAndLoading)}
              </Toned>,
              <Toned key="g" tone={b.deliveryBeforeLoading ? "bad" : "neutral"}>
                {fmtInt(b.deliveryBeforeLoading)} / {fmtInt(b.loadingAndDelivery)}
              </Toned>,
              `${fmtInt(b.amended)} / ${fmtInt(b.total)} · ${fmtPct(b.amended, b.total)}`,
            ])}
          />
          <Note>{TIME_NOTE}</Note>
        </Card>
      </Grid>

      <Card title="Ảnh minh chứng" sub="Tỉ lệ phiếu có ảnh trong kỳ.">
        <HBars
          max={1}
          rows={[
            { label: "Phiếu đóng hàng", s: slips.dong },
            { label: "Phiếu loading", s: slips.loading },
            { label: "Phiếu giao hàng", s: slips.delivery },
          ].map(({ label, s }) => ({
            label,
            n: s.slips ? s.withImages / s.slips : 0,
            value: `${fmtInt(s.withImages)} / ${fmtInt(s.slips)} · ${fmtPct(s.withImages, s.slips)}`,
          }))}
        />
      </Card>
    </div>
  );
}
