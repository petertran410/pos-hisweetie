"use client";

import { useEffect, useRef } from "react";
import * as trackasiagl from "trackasia-gl";
import "trackasia-gl/dist/trackasia-gl.css";
import "./tracking.css";

/**
 * Bản đồ dùng chung module Tracking: TrackAsia GL JS (bản đồ vector TrackAsia, cùng key với gợi ý địa chỉ).
 * Chỉ chạy phía client — nạp qua `TrackingMap` (next/dynamic ssr:false) ở ./TrackingMap.tsx.
 */
export type LatLng = [number, number];

export interface MapVehicle {
  id: number;
  lat: number;
  lng: number;
  course: number;
  /** Màu riêng của xe (cấu hình ở tab Cấu hình) — tô thân marker */
  color: string;
  /** SVG icon loại xe (xe máy / ô tô / bán tải / tải nhỏ / tải lớn), nét currentColor */
  icon: string;
  /** Màu trạng thái (đang chạy / dừng / tắt máy / mất tín hiệu) — chấm nhỏ ở góc */
  statusColor: string;
  /** Trạng thái máy (moving | stopped | acc_off | offline) → hình dạng chấm góc (không chỉ dựa vào màu) */
  status?: string;
  /** Hiện mũi tên hướng chạy (đang chạy / dừng); tắt máy / mất tín hiệu → không, thân mờ đi */
  arrow: boolean;
  label: string;
  /** Dòng thứ 2 dưới biển số (vd tốc độ khi đang chạy) */
  sublabel?: string;
  title?: string;
  selected?: boolean;
  /** Đang tập trung xe khác → mờ đi */
  faded?: boolean;
  /** Thân nhạt (mặc định: khi không có mũi tên hướng — tắt máy / mất tín hiệu) */
  dim?: boolean;
  /** Marker gộp nhiều xe đứng cùng chỗ: số xe (hiện huy hiệu số) */
  stack?: number;
  /** Người tạo phiếu loading của chuyến: thay icon loại xe bằng avatar (không ảnh → chữ cái đầu tên) */
  person?: { name: string; avatar: string | null } | null;
}

export interface MapStop {
  id: number;
  lat: number;
  lng: number;
  /** Chữ trong marker: số thứ tự, "K" cho kho */
  text: string;
  color: string;
  depot?: boolean;
  title?: string;
  active?: boolean;
  /** Thẻ dưới marker: tên khách / kho */
  name?: string;
  /** false → chỉ vẽ vòng tròn, ẩn thẻ thông tin (mặc định hiện) */
  card?: boolean;
  /** Giờ dự kiến tới (đã định dạng, vd "18:18") */
  eta?: string | null;
  /** Giờ tới thật */
  ata?: string | null;
  /** Quá ETA chưa tới (tô đỏ) */
  late?: boolean;
  /** Ghi chú thay giờ (vd "Bỏ qua") */
  note?: string;
  /** Báo đơn giao hàng của điểm: mã (mở trang Báo đơn), giờ báo, tóm tắt, chi tiết khi rê chuột */
  slips?: MapStopSlip[];
  /** Viền ngoài màu xe (phân biệt điểm của các xe khi có nhiều chuyến) */
  ring?: string;
  /** Nhãn xe trước tên trên thẻ (vd biển số rút gọn "233.19") */
  tag?: string;
  /** Đang tập trung xe khác → mờ đi */
  faded?: boolean;
  /** Chỉ gộp các điểm cùng nhóm (vd cùng xe) khi gần nhau trên màn hình */
  group?: string;
}

export interface MapStopSlip {
  code: string;
  href: string;
  time: string;
  text: string;
  title: string;
}

export interface MapLine {
  id: string;
  points: LatLng[];
  color: string;
  weight?: number;
  dashed?: boolean;
  opacity?: number;
  /** Xe của tuyến (chế độ tập trung làm mờ tuyến xe khác) — không ảnh hưởng cách vẽ */
  vehicleId?: number;
}

export interface TrackAsiaMapProps {
  vehicles?: MapVehicle[];
  stops?: MapStop[];
  lines?: MapLine[];
  /** Đổi giá trị → fitBounds lại theo toàn bộ nội dung */
  fitKey?: string | number;
  /** Có → khi fitKey đổi chỉ fit theo các điểm này (vd chuyến của xe đang chọn) thay vì toàn bộ nội dung */
  fitTo?: LatLng[];
  /** Chừa thêm đáy khi fit (px) — khi có thanh điều khiển phủ lên đáy bản đồ */
  fitPadBottom?: number;
  /** Cho kéo marker điểm dừng (sửa toạ độ); trả false → đặt marker về chỗ cũ */
  draggableStops?: boolean;
  onStopDrag?: (
    id: number,
    lat: number,
    lng: number,
  ) => Promise<boolean> | boolean;
  onStopClick?: (id: number) => void;
  onVehicleClick?: (id: number) => void;
  /**
   * Xe chạy mượt giữa 2 lần cập nhật vị trí (theo dõi realtime): nhận điểm GPS mới → trượt đều từ chỗ đang hiện tới
   * điểm mới trong đúng khoảng cách giữa 2 lần cập nhật, nên xe luôn di chuyển thay vì nhảy mỗi ~10 giây.
   * Tắt (mặc định) → đặt thẳng vị trí (vd trình phát hành trình tự nội suy).
   */
  animateVehicles?: boolean;
  /** Hệ số phóng marker / thẻ điểm / nét đường (màn hình TV xem từ xa); mặc định 1 */
  uiScale?: number;
  className?: string;
  style?: React.CSSProperties;
}

const KEY =
  (process.env.NEXT_PUBLIC_TRACKASIA_API_KEY || "").trim() || "public_key";
const STYLE_URL = `https://maps.track-asia.com/styles/v1/streets.json?key=${encodeURIComponent(KEY)}`;
/** Trung tâm mặc định: TP.HCM ([lng, lat] theo chuẩn GL) */
const DEFAULT_CENTER: [number, number] = [106.7009, 10.7769];
const LINES_SOURCE = "vt-lines";
/** Trượt xe: thời lượng lần đầu (= nhịp poll GPS), kẹp theo nhịp đo được; nhảy xa hơn GLIDE_MAX_M → đặt thẳng */
const GLIDE_FIRST_MS = 10_000;
const GLIDE_MIN_MS = 2_000;
const GLIDE_MAX_MS = 15_000;
const GLIDE_MAX_M = 2_000;

type LngLat = [number, number];
type Glide = {
  from: LngLat;
  to: LngLat;
  t0: number;
  /** 0 = đứng yên ở `to` */
  dur: number;
  /** Lúc nhận điểm mới gần nhất (performance.now), null = chưa có lần đổi nào */
  changedAt: number | null;
};

/** Khoảng cách xấp xỉ (m) — đủ dùng để quyết định trượt hay đặt thẳng */
function approxM(a: LngLat, b: LngLat) {
  const k = 111_320;
  const dx = (b[0] - a[0]) * k * Math.cos((a[1] * Math.PI) / 180);
  const dy = (b[1] - a[1]) * k;
  return Math.hypot(dx, dy);
}
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

/**
 * Xoay icon xe (hình nhìn ngang, đầu xe quay sang phải = hướng Đông) theo hướng chạy `course` (0 = Bắc, theo chiều
 * kim đồng hồ). Nửa phía Tây: lật ngang trước rồi xoay để xe không bị lộn ngược.
 */
export function iconTransform(course: number) {
  const c = ((course % 360) + 360) % 360;
  return c <= 180
    ? `rotate(${Math.round(c - 90)}deg)`
    : `rotate(${Math.round(c - 270)}deg) scaleX(-1)`;
}

function vehicleHtml(v: MapVehicle) {
  return (
    `<div class="vt-veh" data-selected="${!!v.selected}" data-dim="${v.dim ?? !v.arrow}" data-faded="${!!v.faded}" data-stack="${!!v.stack}">` +
    (v.arrow
      ? `<div class="vt-veh-heading" style="transform:rotate(${v.course || 0}deg)">` +
        `<i style="border-bottom-color:${v.color}"></i></div>`
      : "") +
    `<div class="vt-veh-body" style="background:${v.color}">` +
    (v.person
      ? // Chữ cái đầu nằm dưới ảnh: ảnh lỗi → ẩn ảnh, lộ chữ
        `<span class="vt-veh-person">${esc(v.person.name.trim().charAt(0).toUpperCase())}` +
        (v.person.avatar
          ? `<img src="${esc(v.person.avatar)}" alt="" onerror="this.remove()">`
          : "") +
        `</span></div>`
      : `<span class="vt-veh-icon" style="transform:${v.arrow ? iconTransform(v.course || 0) : "none"}">${v.icon}</span></div>`) +
    `<span class="vt-veh-status" data-motion="${v.status ?? ""}" style="--vt-status:${v.statusColor}"></span>` +
    // Đang hiện avatar → icon loại xe nhỏ ở góc trên phải (SVG tĩnh trong code)
    (v.person
      ? `<span class="vt-veh-type" style="background:${v.color}">${v.icon}</span>`
      : "") +
    (v.stack ? `<span class="vt-veh-stack">${v.stack}</span>` : "") +
    `<span class="vt-veh-label" style="border-color:${v.color}">${esc(v.label)}` +
    (v.sublabel ? `<span class="vt-veh-sub">${esc(v.sublabel)}</span>` : "") +
    `</span></div>`
  );
}

/** Kích thước thẻ (px) dùng để quyết định gộp: 2 điểm có thẻ chồng nhau trên màn hình → gộp */
const CARD_W = 180;
const CARD_H = 46;
/** Số dòng tối đa trong thẻ danh sách điểm gộp */
const GROUP_MAX_ROWS = 6;

function stopTimeText(s: MapStop) {
  if (s.note) return esc(s.note);
  const parts = [];
  if (s.eta) parts.push(`ETA ${esc(s.eta)}`);
  if (s.ata) parts.push(`ATA ${esc(s.ata)}`);
  return parts.join(" · ");
}

function stopRowHtml(s: MapStop, withNum: boolean) {
  const time = stopTimeText(s);
  return (
    `<div class="vt-sc-row" data-stop="${s.id}" data-active="${!!s.active}">` +
    (withNum
      ? `<b class="vt-sc-num" style="background:${s.color}" data-depot="${!!s.depot}">${esc(s.text)}</b>`
      : "") +
    `<div class="vt-sc-body">` +
    (s.name
      ? `<div class="vt-sc-name">${s.tag ? `<b class="vt-sc-tag">${esc(s.tag)}</b> ` : ""}${esc(s.name)}</div>`
      : "") +
    (time
      ? `<div class="vt-sc-time" data-late="${!!s.late && !s.ata}">${time}</div>`
      : "") +
    (s.slips ?? [])
      .map(
        (b) =>
          `<div class="vt-sc-slip" title="${esc(b.title)}">Báo đơn ` +
          `<a href="${esc(b.href)}" target="_blank" rel="noopener">${esc(b.code)}</a>` +
          ` · ${esc(b.time)}${b.text ? ` · ${esc(b.text)}` : ""}</div>`,
      )
      .join("") +
    `</div></div>`
  );
}

/**
 * Nhãn marker gộp: số thứ tự các điểm trong nhóm ("1 - 3"; kho "K" đứng đầu), không phải số lượng điểm — tránh
 * nhầm với điểm số 2. Nhiều hơn 3 điểm → 2 số đầu + "+n".
 */
function groupLabel(group: MapStop[]) {
  const texts = group
    .map((s) => s.text)
    .sort((a, b) => {
      const na = Number(a);
      const nb = Number(b);
      if (Number.isNaN(na) || Number.isNaN(nb))
        return Number.isNaN(na) ? -1 : Number.isNaN(nb) ? 1 : 0;
      return na - nb;
    });
  return texts.join(" - ");
}

/** Marker 1 điểm hoặc 1 nhóm điểm gần nhau: vòng tròn số + thẻ (tên – ETA – ATA) / danh sách */
function stopGroupHtml(group: MapStop[], draggable: boolean) {
  const first = group[0];
  const multi = group.length > 1;
  const shown = group.filter((s) => s.card !== false);
  const ring = (s: MapStop) => (s.ring ? `;--vt-ring:${s.ring}` : "");
  const circle = multi
    ? `<div class="vt-stop vt-stop-multi" style="background:${first.color}${ring(first)}" data-ring="${!!first.ring}" title="${group.length} điểm gần nhau (${esc(group.map((s) => s.text).join(", "))}) — bấm để phóng to">${esc(groupLabel(group))}</div>`
    : `<div class="vt-stop" style="background:${first.color}${ring(first)}" data-ring="${!!first.ring}" data-depot="${!!first.depot}" ` +
      `data-draggable="${draggable}" data-active="${!!first.active}">${esc(first.text)}</div>`;
  const rows = multi
    ? shown
        .slice(0, GROUP_MAX_ROWS)
        .map((s) => stopRowHtml(s, true))
        .join("") +
      (shown.length > GROUP_MAX_ROWS
        ? `<div class="vt-sc-more">+${shown.length - GROUP_MAX_ROWS} điểm — phóng to để xem</div>`
        : "")
    : first.card !== false && (first.name || stopTimeText(first))
      ? stopRowHtml(first, false)
      : "";
  const faded = group.every((s) => s.faded);
  return `<div class="vt-stop-wrap" data-faded="${faded}">${circle}${rows ? `<div class="vt-sc-card" data-multi="${multi}">${rows}</div>` : ""}</div>`;
}

/** Gộp điểm theo khoảng cách trên màn hình ở mức zoom hiện tại (thẻ chồng nhau → cùng nhóm), chỉ trong cùng `group` */
function clusterStops(map: trackasiagl.Map, stops: MapStop[], scale: number) {
  const groups: { stops: MapStop[]; x: number; y: number }[] = [];
  for (const s of stops) {
    const p = map.project([s.lng, s.lat]);
    const g = groups.find(
      (g) =>
        g.stops[0].group === s.group &&
        Math.abs(g.x - p.x) < CARD_W * scale &&
        Math.abs(g.y - p.y) < CARD_H * scale,
    );
    if (g) g.stops.push(s);
    else groups.push({ stops: [s], x: p.x, y: p.y });
  }
  return groups.map((g) => g.stops);
}

function linesGeoJson(lines: MapLine[] | undefined, scale = 1) {
  return {
    type: "FeatureCollection" as const,
    features: (lines ?? [])
      .filter((l) => l.points.length >= 2)
      .map((l) => ({
        type: "Feature" as const,
        properties: {
          color: l.color,
          weight: (l.weight ?? 4) * scale,
          opacity: l.opacity ?? 0.85,
          dashed: !!l.dashed,
        },
        geometry: {
          type: "LineString" as const,
          coordinates: l.points.map(([lat, lng]) => [lng, lat]),
        },
      })),
  };
}

export function TrackAsiaMap({
  vehicles,
  stops,
  lines,
  fitKey,
  fitTo,
  fitPadBottom = 0,
  draggableStops = false,
  onStopDrag,
  onStopClick,
  onVehicleClick,
  animateVehicles = false,
  uiScale = 1,
  className = "",
  style,
}: TrackAsiaMapProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<trackasiagl.Map | null>(null);
  const loaded = useRef(false);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const scaleRef = useRef(uiScale);
  scaleRef.current = uiScale;
  const stopMarkers = useRef<trackasiagl.Marker[]>([]);
  const vehicleMarkers = useRef(new Map<number, trackasiagl.Marker>());
  const glides = useRef(new Map<number, Glide>());
  const glideRaf = useRef(0);
  // Callback mới nhất (tránh closure cũ trong handler của marker)
  const cb = useRef({ onStopDrag, onStopClick, onVehicleClick });
  cb.current = { onStopDrag, onStopClick, onVehicleClick };

  // Tạo map 1 lần, dọn khi unmount
  useEffect(() => {
    if (!elRef.current) return;
    const map = new trackasiagl.Map({
      container: elRef.current,
      style: STYLE_URL,
      center: DEFAULT_CENTER,
      zoom: 12,
      attributionControl: { compact: true },
    });
    map.addControl(
      new trackasiagl.NavigationControl({ showCompass: false }),
      "top-left",
    );
    map.on("load", () => {
      map.addSource(LINES_SOURCE, {
        type: "geojson",
        data: linesGeoJson(linesRef.current, scaleRef.current),
      });
      for (const dashed of [false, true]) {
        map.addLayer({
          id: dashed ? "vt-lines-dashed" : "vt-lines-solid",
          type: "line",
          source: LINES_SOURCE,
          filter: ["==", ["get", "dashed"], dashed],
          layout: {
            "line-cap": dashed ? "butt" : "round",
            "line-join": "round",
          },
          paint: {
            "line-color": ["get", "color"],
            "line-width": ["get", "weight"],
            "line-opacity": ["get", "opacity"],
            ...(dashed ? { "line-dasharray": [1.5, 2] } : {}),
          },
        });
      }
      loaded.current = true;
    });
    mapRef.current = map;
    // Khung đổi kích thước (đổi tab, xoay màn hình) → vẽ lại canvas
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(elRef.current);
    const vMarkers = vehicleMarkers.current;
    const vGlides = glides.current;
    return () => {
      ro.disconnect();
      cancelAnimationFrame(glideRaf.current);
      vMarkers.clear();
      vGlides.clear();
      stopMarkers.current = [];
      loaded.current = false;
      mapRef.current = null;
      map.remove();
    };
  }, []);

  // Đường: cập nhật dữ liệu nguồn GeoJSON (trước khi style tải xong → nạp ở sự kiện load)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded.current) return;
    (
      map.getSource(LINES_SOURCE) as trackasiagl.GeoJSONSource | undefined
    )?.setData(linesGeoJson(lines, uiScale));
  }, [lines, uiScale]);

  // Điểm dừng: gộp theo màn hình, vẽ lại khi dữ liệu đổi hoặc đổi mức zoom (sửa toạ độ → không gộp để kéo được)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const render = () => {
      for (const m of stopMarkers.current) m.remove();
      const list = stops ?? [];
      const groups = draggableStops
        ? list.map((s) => [s])
        : clusterStops(map, list, uiScale);
      stopMarkers.current = groups.map((group) => {
        const first = group[0];
        const multi = group.length > 1;
        const draggable = !multi && draggableStops && !first.depot;
        const el = document.createElement("div");
        el.innerHTML = stopGroupHtml(group, draggable);
        if (!multi && first.title) el.title = first.title;
        el.style.zIndex = group.some((s) => s.active)
          ? "2"
          : group.every((s) => s.faded)
            ? "0"
            : "1";
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          // Bấm mã báo đơn → chỉ mở trang Báo đơn (tab mới)
          if ((e.target as HTMLElement).closest("a")) return;
          const row = (e.target as HTMLElement).closest<HTMLElement>(
            "[data-stop]",
          );
          if (row) return cb.current.onStopClick?.(Number(row.dataset.stop));
          if (!multi) return cb.current.onStopClick?.(first.id);
          // Bấm vòng tròn nhóm → phóng tới nhóm (đủ chỗ sẽ tự tách)
          const b = new trackasiagl.LngLatBounds();
          for (const s of group) b.extend([s.lng, s.lat]);
          map.fitBounds(b, { padding: 120, maxZoom: 18, duration: 500 });
        });
        const lat = group.reduce((a, s) => a + s.lat, 0) / group.length;
        const lng = group.reduce((a, s) => a + s.lng, 0) / group.length;
        const m = new trackasiagl.Marker({ element: el, draggable })
          .setLngLat([lng, lat])
          .addTo(map);
        if (draggable) {
          m.on("dragend", async () => {
            const p = m.getLngLat();
            const ok =
              (await cb.current.onStopDrag?.(first.id, p.lat, p.lng)) ?? false;
            if (!ok) m.setLngLat([first.lng, first.lat]);
          });
        }
        return m;
      });
    };
    render();
    map.on("zoomend", render);
    return () => {
      map.off("zoomend", render);
    };
  }, [stops, draggableStops, uiScale]);

  // Xe: cập nhật tại chỗ theo id (realtime 10 giây/lần); animateVehicles → trượt tới điểm mới
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = vehicleMarkers.current;
    const now = performance.now();
    const smooth =
      animateVehicles &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let moving = false;
    const seen = new Set<number>();
    for (const v of vehicles ?? []) {
      seen.add(v.id);
      const to: LngLat = [v.lng, v.lat];
      let m = markers.get(v.id);
      const g = glides.current.get(v.id);
      if (m && smooth && (!g || g.to[0] !== to[0] || g.to[1] !== to[1])) {
        // Điểm GPS mới: trượt từ chỗ đang hiện, thời lượng = khoảng giữa 2 lần nhận điểm mới (đo được)
        const from = m.getLngLat().toArray() as LngLat;
        const dur =
          approxM(from, to) > GLIDE_MAX_M
            ? 0
            : g?.changedAt == null
              ? GLIDE_FIRST_MS
              : Math.min(
                  GLIDE_MAX_MS,
                  Math.max(GLIDE_MIN_MS, now - g.changedAt),
                );
        glides.current.set(v.id, { from, to, t0: now, dur, changedAt: now });
        if (dur) moving = true;
        else m.setLngLat(to);
      } else if (!m || !smooth) {
        glides.current.set(v.id, {
          from: to,
          to,
          t0: now,
          dur: 0,
          changedAt: null,
        });
      }
      if (!m) {
        const el = document.createElement("div");
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          cb.current.onVehicleClick?.(v.id);
        });
        m = new trackasiagl.Marker({ element: el })
          .setLngLat([v.lng, v.lat])
          .addTo(map);
        markers.set(v.id, m);
      } else if (!smooth) {
        m.setLngLat(to);
      }
      const el = m.getElement();
      el.innerHTML = vehicleHtml(v);
      el.title = v.title ?? "";
      el.style.zIndex = v.selected ? "4" : v.faded ? "2" : "3";
    }
    for (const [id, m] of markers) {
      if (!seen.has(id)) {
        m.remove();
        markers.delete(id);
        glides.current.delete(id);
      }
    }
    if (!moving || glideRaf.current) return;
    // Một vòng rAF cho mọi xe đang trượt; dừng khi tất cả tới nơi (tab ẩn → rAF tạm dừng, quay lại tính theo giờ)
    const tick = () => {
      const t = performance.now();
      let active = false;
      for (const [id, gl] of glides.current) {
        if (!gl.dur) continue;
        const f = Math.min(1, (t - gl.t0) / gl.dur);
        markers
          .get(id)
          ?.setLngLat([
            gl.from[0] + (gl.to[0] - gl.from[0]) * f,
            gl.from[1] + (gl.to[1] - gl.from[1]) * f,
          ]);
        if (f < 1) active = true;
        else gl.dur = 0;
      }
      glideRaf.current = active ? requestAnimationFrame(tick) : 0;
    };
    glideRaf.current = requestAnimationFrame(tick);
  }, [vehicles, animateVehicles]);

  // Khung nhìn theo nội dung khi fitKey đổi (chạy sau các effect vẽ ở trên)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitKey === undefined) return;
    const pts: LatLng[] = fitTo?.length
      ? fitTo
      : [
          ...(lines ?? []).flatMap((l) => l.points),
          ...(stops ?? []).map((s): LatLng => [s.lat, s.lng]),
          ...(vehicles ?? []).map((v): LatLng => [v.lat, v.lng]),
        ];
    if (!pts.length) return;
    if (pts.length === 1) {
      const jump = () =>
        map.jumpTo({ center: [pts[0][1], pts[0][0]], zoom: 15 });
      if (loaded.current) jump();
      else map.once("load", jump);
      return;
    }
    const bounds = new trackasiagl.LngLatBounds();
    for (const [lat, lng] of pts) bounds.extend([lng, lat]);
    const fit = () =>
      map.fitBounds(bounds, {
        padding: {
          top: 48 * scaleRef.current,
          left: 48 * scaleRef.current,
          right: 48 * scaleRef.current,
          bottom: 48 * scaleRef.current + fitPadBottom,
        },
        maxZoom: 16,
        duration: 0,
      });
    // Style chưa tải xong → tâm / zoom mặc định của style sẽ đè lên khung vừa fit; chờ load rồi mới fit
    if (loaded.current) fit();
    else map.once("load", fit);
    // Chỉ fit khi fitKey đổi, không theo từng lần vị trí cập nhật
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  return (
    <div
      ref={elRef}
      className={`vt-map ${className}`}
      style={{ ...style, ["--vt-ui" as string]: uiScale }}
    />
  );
}
