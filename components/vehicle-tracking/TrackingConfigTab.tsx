"use client";

import { useEffect, useMemo, useState } from "react";
import { KeyRound, Pause, Play, RefreshCw, Search } from "lucide-react";
import { LeadCard } from "@/components/reports/lead/leadUi";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { toast } from "sonner";
import { confirmAction } from "@/lib/chat/confirm";
import { useCan } from "@/lib/hooks/useCan";
import { useVehicles } from "@/lib/hooks/useVehicles";
import {
  useAssignDevice,
  useSetVehicleColor,
  useGpsDevices,
  useTrackingRuntime,
  useTrackingRuntimeAction,
} from "@/lib/hooks/useVehicleTracking";
import { vehicleText } from "@/lib/internal-finance/vehicle-constants";
import { ago, fmtDateTime } from "@/lib/vehicle-tracking/format";
import {
  VEHICLE_SWATCHES,
  vehicleMapColor,
} from "@/lib/vehicle-tracking/vehicle-icons";
import type {
  GpsDevice,
  TrackingRuntimeStatus,
} from "@/lib/types/vehicleTracking";
import { Empty, ErrorNote, useNow } from "./ui";
import { VehicleTypeIcon } from "./VehicleTypeIcon";

const TOKEN_SOURCE: Record<string, string> = {
  manual: "Dán tay",
  login: "Tự đăng nhập",
};

/** Tab "Cấu hình" (vehicle_tracking:manage): nguồn GPS VN Track, token dự phòng, gán thiết bị ↔ xe. */
export function TrackingConfigTab(_props: { branchId: number | null }) {
  const canManage = useCan("vehicle_tracking", "manage");
  if (!canManage)
    return <Empty text="Cần quyền Quản lý Tracking để xem cấu hình." />;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <RuntimeCard />
        <TokenCard />
      </div>
      <DevicesCard />
    </div>
  );
}

function RuntimeCard() {
  const { data: rt, error, isLoading } = useTrackingRuntime();
  const action = useTrackingRuntimeAction();
  const now = useNow();
  if (error)
    return (
      <LeadCard title="Nguồn GPS (VN Track)">
        <ErrorNote error={error} what="trạng thái nguồn GPS" />
      </LeadCard>
    );
  if (isLoading || !rt) return <div className="dt-sk h-[320px] rounded-xl" />;
  const toggle = async () => {
    if (rt.paused) {
      if (await confirmAction("Tiếp tục lấy vị trí xe từ VN Track?"))
        action.mutate({ action: "resume" });
    } else if (
      await confirmAction(
        "Tạm dừng lấy vị trí xe? Bản đồ và theo dõi chuyến sẽ đứng yên.",
      )
    ) {
      action.mutate({ action: "pause" });
    }
  };
  return (
    <LeadCard
      title="Nguồn GPS (VN Track)"
      subtitle="Poll 10 giây/lần, chỉ máy chủ giữ quyền leader mới lấy dữ liệu."
      right={
        <button
          type="button"
          disabled={action.isPending || !rt.enabled}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-white disabled:opacity-50 ${rt.paused ? "bg-brand" : "bg-amber-600"}`}
          onClick={toggle}
        >
          {rt.paused ? (
            <Play className="h-4 w-4" />
          ) : (
            <Pause className="h-4 w-4" />
          )}
          {rt.paused ? "Tiếp tục" : "Tạm dừng"}
        </button>
      }
    >
      <ul className="space-y-1.5 text-[13px]">
        <Item
          label="Bật ở máy chủ (VEHICLE_TRACKING_ENABLED)"
          value={rt.enabled ? "Bật" : "Tắt"}
          warn={!rt.enabled}
        />
        <Item
          label="Lấy dữ liệu"
          value={rt.paused ? "Đang tạm dừng" : "Đang chạy"}
          warn={rt.paused}
        />
        <Item
          label="Leader"
          value={
            rt.leader
              ? `${rt.leader}${rt.leaderAlive ? "" : " (mất lease)"}`
              : "Chưa có"
          }
          warn={!rt.leaderAlive}
        />
        <Item
          label="Lần poll cuối"
          value={
            rt.lastPollAt
              ? `${ago(rt.lastPollAt, now)} · ${fmtDateTime(rt.lastPollAt)}`
              : "—"
          }
        />
        <Item
          label="Lần thành công cuối"
          value={
            rt.lastOkAt
              ? `${ago(rt.lastOkAt, now)} · ${fmtDateTime(rt.lastOkAt)}`
              : "—"
          }
          warn={!rt.lastOkAt}
        />
        <Item
          label="Lỗi liên tiếp"
          value={String(rt.consecutiveFailures)}
          warn={rt.consecutiveFailures > 0}
        />
        <Item
          label="Token"
          value={
            rt.tokenSource
              ? `${TOKEN_SOURCE[rt.tokenSource] ?? rt.tokenSource}${rt.tokenAt ? ` · ${fmtDateTime(rt.tokenAt)}` : ""}`
              : "Chưa có"
          }
          warn={!rt.tokenSource}
        />
        <Item
          label="Tự đăng nhập lại"
          value={
            rt.loginConfigured
              ? `Làm mới 06:00 / 20:00${rt.nextRefreshAt ? ` · kế tiếp ${fmtDateTime(rt.nextRefreshAt)}` : ""}`
              : "Chưa cấu hình (chỉ dán tay)"
          }
          warn={!rt.loginConfigured}
        />
        <Item
          label="Số lần đăng nhập hôm nay"
          value={`${rt.loginsToday} / ${rt.maxLoginsPerDay}${rt.lastLoginAt ? ` · lần cuối ${fmtDateTime(rt.lastLoginAt)}` : ""}`}
          warn={rt.loginsToday >= rt.maxLoginsPerDay}
        />
        <Item label="Xe đang theo dõi" value={String(rt.trackedVehicles)} />
      </ul>
      {rt.lastError && (
        <div
          className="mt-2 rounded-lg px-3 py-2 text-[12.5px]"
          style={{
            background: "rgba(192, 57, 43, 0.08)",
            color: "var(--dt-error)",
          }}
        >
          Lỗi gần nhất: {rt.lastError}
        </div>
      )}
      <AccountTree tree={rt.customerTree} />
    </LeadCard>
  );
}

function AccountTree({
  tree,
}: {
  tree: TrackingRuntimeStatus["customerTree"];
}) {
  if (!tree.length) return null;
  return (
    <div className="mt-3">
      <div
        className="mb-1 text-[12px] font-semibold"
        style={{ color: "var(--dt-text-secondary)" }}
      >
        Tài khoản trong cây VN Track
      </div>
      <div className="flex flex-wrap gap-1.5 text-[12.5px]">
        {tree.map((c) => (
          <span
            key={c.customerId}
            className="rounded-full px-2 py-0.5"
            style={{ background: "var(--dt-bg-soft)" }}
          >
            {c.name}: <b>{c.deviceCount}</b> thiết bị
          </span>
        ))}
      </div>
    </div>
  );
}

function TokenCard() {
  const action = useTrackingRuntimeAction();
  const { data: rt } = useTrackingRuntime();
  const [token, setToken] = useState("");
  const refresh = async () => {
    if (
      !(await confirmAction(
        "Đăng nhập lại VN Track để lấy token mới ngay? Lần này tính vào giới hạn số lần đăng nhập mỗi ngày.",
      ))
    )
      return;
    action.mutate(
      { action: "refresh_token" },
      { onSuccess: () => toast.success("Đã làm mới token VN Track") },
    );
  };
  const submit = async () => {
    const t = token.trim();
    if (!t) return;
    if (
      !(await confirmAction(
        "Dùng token này cho nguồn GPS? Token cũ sẽ bị thay thế.",
      ))
    )
      return;
    action.mutate(
      { action: "set_token", token: t },
      { onSuccess: () => setToken("") },
    );
  };
  return (
    <LeadCard
      title="Token dự phòng"
      subtitle="Khi tự đăng nhập lại bị chặn (vượt số lần/ngày) — đăng nhập VN Track trên web rồi dán token vào đây. Token được mã hoá, không hiển thị lại."
      right={
        rt?.loginConfigured ? (
          <button
            type="button"
            disabled={action.isPending}
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-medium disabled:opacity-50"
            style={{ borderColor: "var(--dt-border)" }}
          >
            <RefreshCw
              className={`h-4 w-4 ${action.isPending && action.variables?.action === "refresh_token" ? "animate-spin" : ""}`}
            />
            Làm mới ngay
          </button>
        ) : undefined
      }
    >
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          className="dt-input dt-input-sm min-w-0 flex-1 dt-mono"
          placeholder="Dán token VN Track"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          aria-label="Token VN Track"
        />
        <button
          type="submit"
          disabled={!token.trim() || action.isPending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-[13px] font-medium text-white disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" /> Lưu token
        </button>
      </form>
    </LeadCard>
  );
}

function DevicesCard() {
  const devices = useGpsDevices();
  const vehicles = useVehicles({});
  const assign = useAssignDevice();
  const now = useNow();
  const [search, setSearch] = useState("");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(devices.data ?? [])]
      .filter(
        (d) =>
          !q ||
          [
            d.imei,
            d.deviceName,
            d.vntrackCustomerName,
            d.vehiclePlate ?? "",
          ].some((x) => x.toLowerCase().includes(q)),
      )
      .sort(
        (a, b) =>
          a.vntrackCustomerName.localeCompare(b.vntrackCustomerName) ||
          a.deviceName.localeCompare(b.deviceName),
      );
  }, [devices.data, search]);
  // Xe đang gắn thiết bị nào (để cảnh báo khi gán trùng)
  const imeiByVehicle = useMemo(
    () =>
      new Map(
        (devices.data ?? [])
          .filter((d) => d.vehicleId)
          .map((d) => [d.vehicleId!, d]),
      ),
    [devices.data],
  );

  const vehicleOptions = (d: GpsDevice) => {
    const opts = (vehicles.data ?? []).map((v) => {
      const other = imeiByVehicle.get(v.id);
      return {
        value: String(v.id),
        label: `${vehicleText(v)}${v.branch?.name ? ` — ${v.branch.name}` : ""}${
          other && other.imei !== d.imei ? " (đang gắn thiết bị khác)" : ""
        }`,
      };
    });
    // Xe đã gán nhưng không còn trong danh sách xe đang dùng
    if (d.vehicleId && !opts.some((o) => o.value === String(d.vehicleId)))
      opts.unshift({
        value: String(d.vehicleId),
        label: d.vehiclePlate ?? `Xe #${d.vehicleId}`,
      });
    return opts;
  };

  const onAssign = async (d: GpsDevice, value: string) => {
    const vehicleId = Number(value) || null;
    if (vehicleId === d.vehicleId) return;
    const v = vehicles.data?.find((x) => x.id === vehicleId);
    const other = vehicleId ? imeiByVehicle.get(vehicleId) : undefined;
    const text = !vehicleId
      ? `Bỏ gán thiết bị ${d.deviceName} khỏi xe ${d.vehiclePlate ?? ""}?`
      : `Gán thiết bị ${d.deviceName} (${d.imei}) cho xe ${v ? vehicleText(v) : vehicleId}?${
          other && other.imei !== d.imei
            ? ` Xe đang gắn thiết bị ${other.deviceName} — thiết bị đó sẽ bị bỏ gán.`
            : ""
        }`;
    if (await confirmAction(text)) assign.mutate({ imei: d.imei, vehicleId });
  };

  return (
    <LeadCard
      title="Thiết bị GPS ↔ xe"
      subtitle="Danh sách thiết bị lấy trực tiếp từ VN Track (mọi tài khoản trong cây). Gán thiết bị cho xe đang dùng để hiện trên bản đồ."
      right={
        <button
          type="button"
          className="dt-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px]"
          disabled={devices.isFetching}
          onClick={() => devices.refetch()}
        >
          <RefreshCw
            className={`h-4 w-4 ${devices.isFetching ? "animate-spin" : ""}`}
          />{" "}
          Tải lại
        </button>
      }
    >
      <div className="mb-3 relative max-w-xs">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2"
          style={{ color: "var(--dt-text-muted)" }}
        />
        <input
          className="dt-input dt-input-sm w-full"
          style={{ paddingLeft: 32 }}
          placeholder="Tìm IMEI, tên thiết bị, biển số…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Tìm thiết bị"
        />
      </div>
      {devices.error ? (
        <ErrorNote error={devices.error} what="thiết bị VN Track" />
      ) : devices.isLoading ? (
        <div className="dt-sk h-40" />
      ) : !rows.length ? (
        <Empty
          text={
            search
              ? "Không có thiết bị khớp."
              : "Không thấy thiết bị nào (nguồn GPS chưa có token?)."
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="vt-table">
            <thead>
              <tr>
                <th>Thiết bị</th>
                <th>IMEI</th>
                <th>Tài khoản VN Track</th>
                <th>GPS cuối</th>
                <th>Xe</th>
                <th>Màu trên bản đồ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.imei}>
                  <td className="font-medium">{d.deviceName}</td>
                  <td
                    className="dt-mono"
                    style={{ color: "var(--dt-text-secondary)" }}
                  >
                    {d.imei}
                  </td>
                  <td>{d.vntrackCustomerName}</td>
                  <td
                    className="whitespace-nowrap"
                    title={fmtDateTime(d.lastGpsTime)}
                  >
                    {ago(d.lastGpsTime, now)}
                  </td>
                  <td>
                    <div className="w-[280px]">
                      <SearchableSelect
                        size="sm"
                        clearable
                        value={d.vehicleId ? String(d.vehicleId) : ""}
                        disabled={assign.isPending || vehicles.isLoading}
                        onChange={(v) => void onAssign(d, v)}
                        placeholder="— Chưa gán —"
                        searchPlaceholder="Tìm biển số, loại xe…"
                        options={vehicleOptions(d)}
                      />
                    </div>
                  </td>
                  <td>
                    {d.vehicleId ? (
                      <ColorCell
                        vehicleId={d.vehicleId}
                        color={d.vehicleColor}
                        vehicleType={
                          vehicles.data?.find((v) => v.id === d.vehicleId)
                            ?.vehicleType ?? "CAR"
                        }
                      />
                    ) : (
                      <span style={{ color: "var(--dt-text-muted)" }}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {vehicles.error && (
        <p className="mt-2 text-[12px] text-red-600">
          Không tải được danh sách xe: {(vehicles.error as Error).message}
        </p>
      )}
    </LeadCard>
  );
}

/**
 * Màu xe trên bản đồ: chọn nhanh từ bảng màu hoặc màu tự do; "Mặc định" = màu theo id xe. Lưu khi chọn
 * (màu tự do: lưu sau khi ngừng kéo 0,6 giây).
 */
function ColorCell({
  vehicleId,
  color,
  vehicleType,
}: {
  vehicleId: number;
  color: string | null;
  vehicleType: string;
}) {
  const setColor = useSetVehicleColor();
  const current = vehicleMapColor(vehicleId, color);
  const [draft, setDraft] = useState(current);
  useEffect(() => setDraft(current), [current]);
  useEffect(() => {
    if (draft.toLowerCase() === current.toLowerCase()) return;
    const t = setTimeout(
      () => setColor.mutate({ vehicleId, color: draft }),
      600,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);
  const save = (c: string | null) => setColor.mutate({ vehicleId, color: c });

  return (
    <div className="flex items-center gap-2">
      <VehicleTypeIcon vehicleType={vehicleType} color={draft} size={26} />
      <div
        className="flex flex-wrap gap-1"
        role="radiogroup"
        aria-label="Bảng màu"
      >
        {VEHICLE_SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={draft.toLowerCase() === c}
            aria-label={`Màu ${c}`}
            disabled={setColor.isPending}
            onClick={() => {
              setDraft(c);
              save(c);
            }}
            className="h-4 w-4 rounded-full border-2"
            style={{
              background: c,
              borderColor:
                draft.toLowerCase() === c
                  ? "var(--dt-text-primary, #0d3b42)"
                  : "transparent",
            }}
          />
        ))}
      </div>
      <label
        className="relative inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded border text-[10px]"
        title="Màu khác"
      >
        <span className="sr-only">Chọn màu khác</span>
        <input
          type="color"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        <span aria-hidden>…</span>
      </label>
      {color && (
        <button
          type="button"
          onClick={() => save(null)}
          disabled={setColor.isPending}
          className="text-[12px] hover:underline"
          style={{ color: "var(--dt-text-muted)" }}
        >
          Mặc định
        </button>
      )}
    </div>
  );
}

function Item({
  label,
  value,
  warn,
}: {
  label: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <li className="flex justify-between gap-3">
      <span style={{ color: "var(--dt-text-secondary)" }}>{label}</span>
      <span
        className={`text-right font-medium ${warn ? "text-amber-700" : ""}`}
      >
        {value}
      </span>
    </li>
  );
}
