"use client";

import type { IssueType, KhoVanPacking } from "@/lib/api/khoVan";
import { TIME_NOTE } from "./OverviewPanel";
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
  fmtPct,
  toneOf,
} from "./ui";

const LABEL: Record<string, string> = {
  lt30m: "< 30′",
  "30m-2h": "30′–2h",
  "2h-4h": "2–4h",
  "4h-8h": "4–8h",
  gt8h: "> 8h",
  before: "Loading trước",
  lt5m: "< 5′",
  "5m-30m": "5–30′",
  gt2h: "> 2h",
};

/** Trang Đóng hàng: phụ kho kiểm đủ hàng theo hoá đơn. */
export function PackingPanel({
  data,
  slipLabel,
  onOpenIssue,
}: {
  data: KhoVanPacking;
  slipLabel: string | null;
  onOpenIssue: (t: IssueType) => void;
}) {
  const { flow, slips } = data;
  const cov = (x: { total: number; checked: number }) => ({ n: x.total ? x.checked / x.total : 0, value: `${fmtInt(x.checked)} · ${fmtPct(x.checked, x.total)}` });
  const groups = [
    { label: "HĐ < 2 triệu", ...cov(data.byValue.lt2m) },
    { label: "HĐ 2–10 triệu", ...cov(data.byValue.lt10m) },
    { label: "HĐ ≥ 10 triệu", ...cov(data.byValue.gte10m) },
    { label: "Có hàng lạnh", ...cov(data.byCold.cold) },
    { label: "Không hàng lạnh", ...cov(data.byCold.normal) },
  ];
  const under5 = data.dongToLoading.find((b) => b.key === "lt5m")?.n ?? 0;

  return (
    <div className="space-y-4">
      <SlipFilterNote label={slipLabel} />
      <KpiGrid>
        <Kpi label="Phiếu đóng hàng" value={fmtInt(slips.slips)} note={`${fmtInt(slips.cancelled)} phiếu huỷ · ${fmtPct(slips.withImages, slips.slips)} có ảnh`} />
        {slipLabel ? (
          <Kpi label="Hoá đơn được kiểm" value={fmtInt(flow.withDong)} note={`trong ${fmtInt(flow.total)} hoá đơn đã chọn`} />
        ) : (
          <Kpi
            label="Hoá đơn được kiểm"
            value={fmtPct(flow.withDong, flow.total)}
            note={`${fmtInt(flow.withDong)} / ${fmtInt(flow.total)} hoá đơn`}
            tone={toneOf(flow.withDong, flow.total, 0.8, 0.3)}
          />
        )}
        <Kpi label="Số kiện đã đóng" value={fmtInt(slips.packages)} note={slips.slips ? `${(slips.packages / slips.slips).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} kiện / phiếu` : undefined} />
        <Kpi label="Hoá đơn → phiếu đóng" value={fmtDuration(flow.minutes.invoiceToDong)} note="Trung vị" />
        <Kpi
          label="Phiếu đóng → loading"
          value={fmtDuration(flow.minutes.dongToLoading)}
          note={`Trung vị · ${fmtInt(under5)} hoá đơn dưới 5′`}
          tone={under5 > flow.dongAndLoading / 2 ? "warn" : "neutral"}
        />
        <Kpi label="Kết quả kiểm" value="Chưa có" note="Cần ghi đủ / thiếu / sai trên phiếu đóng" />
      </KpiGrid>

      <Grid>
        <Card title="Tỉ lệ được kiểm theo nhóm hoá đơn" sub="Nên ưu tiên kiểm hoá đơn giá trị lớn và hàng lạnh.">
          <HBars rows={groups} max={1} />
        </Card>
        <Card
          title="Theo chi nhánh"
          action={
            <button type="button" onClick={() => onOpenIssue("no_dong")} className="text-xs font-medium text-brand hover:underline">
              Hoá đơn chưa kiểm →
            </button>
          }>
          <MiniTable
            caption="Tỉ lệ hoá đơn được kiểm theo chi nhánh"
            head={["Chi nhánh", "Hoá đơn", "Được kiểm", "Tỉ lệ"]}
            rows={data.branches.map((b) => [
              b.name,
              fmtInt(b.total),
              fmtInt(b.withDong),
              <Toned key="t" tone={toneOf(b.withDong, b.total, 0.8, 0.1)}>
                {fmtPct(b.withDong, b.total)}
              </Toned>,
            ])}
          />
        </Card>
      </Grid>

      <Grid>
        <Card title="Hoá đơn → phiếu đóng" sub="Số hoá đơn theo thời gian chờ từ lúc tạo hoá đơn tới phiếu đóng.">
          <VBars label="Phân bố thời gian từ hoá đơn tới phiếu đóng" color="bg-brand-mid" rows={data.invoiceToDong.map((b) => ({ label: LABEL[b.key], n: b.n }))} />
          <Note>{TIME_NOTE}</Note>
        </Card>
        <Card
          title="Phiếu đóng → loading"
          sub="Phiếu đóng lập sát giờ lên xe là kiểm vội hoặc lập bù."
          action={
            <button type="button" onClick={() => onOpenIssue("loading_before_dong")} className="text-xs font-medium text-brand hover:underline">
              Loading trước phiếu đóng →
            </button>
          }>
          <VBars label="Phân bố thời gian từ phiếu đóng tới loading" color="bg-brand-dark" rows={data.dongToLoading.map((b) => ({ label: LABEL[b.key], n: b.n }))} />
        </Card>
      </Grid>

      <Grid>
        <Card title="Phiếu đóng theo giờ" sub="Giờ lập phiếu (giờ Việt Nam).">
          <VBars label="Số phiếu đóng theo giờ trong ngày" rows={data.byHour.map((h) => ({ label: `${h.hour}h`, n: h.n }))} />
        </Card>
        <Card title="Năng suất theo phụ kho">
          <MiniTable
            caption="Số phiếu đóng theo người lập"
            head={["Phụ kho", "Phiếu", "Hoá đơn", "Có ảnh"]}
            rows={data.byPerson.map((p) => [p.name, fmtInt(p.slips), fmtInt(p.invoices), fmtPct(p.withImages, p.slips)])}
          />
        </Card>
      </Grid>
    </div>
  );
}
