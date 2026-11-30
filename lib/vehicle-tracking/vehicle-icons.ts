/**
 * Icon loại xe + màu xe trên bản đồ Tracking. SVG nét (stroke = currentColor) để dùng cả trong marker
 * (chuỗi HTML, nét trắng trên nền màu xe) và trong danh sách (component VehicleTypeIcon).
 */

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

/** Theo loại xe POS (VEHICLE_TYPES): xe máy, ô tô, bán tải, tải nhỏ, tải lớn */
export const VEHICLE_TYPE_ICON: Record<string, string> = {
  // lucide "motorbike"
  MOTORBIKE: svg(
    '<path d="m18 14-1-3"/><path d="m3 9 6 2a2 2 0 0 1 2-2h2a2 2 0 0 1 1.99 1.81"/>' +
      '<path d="M8 17h3a1 1 0 0 0 1-1 6 6 0 0 1 6-6 1 1 0 0 0 1-1v-.75A5 5 0 0 0 17 5"/>' +
      '<circle cx="19" cy="17" r="3"/><circle cx="5" cy="17" r="3"/>',
  ),
  // lucide "car"
  CAR: svg(
    '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/>' +
      '<circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  ),
  // Bán tải: thùng hở thấp phía sau + cabin
  PICKUP: svg(
    '<path d="M2 16v-4h9V8h5l4 4.5V16a1 1 0 0 1-1 1h-1"/><path d="M2 16a1 1 0 0 0 1 1h1"/>' +
      '<path d="M13 8v4.5h7"/><path d="M8 17h6"/><circle cx="6" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
  ),
  // lucide "truck" (thùng kín nhỏ)
  TRUCK_SMALL: svg(
    '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/>' +
      '<path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/>' +
      '<circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  ),
  // Tải lớn: thùng dài có gân + 3 bánh
  TRUCK_LARGE: svg(
    '<path d="M15 17V4H2a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1"/><path d="M1 9h14"/><path d="M1 13h14"/>' +
      '<path d="M15 8h3.5l4.5 5v3a1 1 0 0 1-1 1h-.5"/><path d="M11 17h5.5"/><path d="M6.5 17h.5"/>' +
      '<circle cx="4.5" cy="17.5" r="1.8"/><circle cx="9" cy="17.5" r="1.8"/><circle cx="19" cy="17.5" r="1.8"/>',
  ),
};

export const vehicleTypeIcon = (vehicleType: string) =>
  VEHICLE_TYPE_ICON[vehicleType] ?? VEHICLE_TYPE_ICON.CAR;

/**
 * Bảng màu mặc định theo id xe (vị trí = (id - 1) % 12). Sắp để xe cùng kho (id liên tiếp: Kho SG 1–5, Kho HN 6–11)
 * nhận các màu khác hẳn nhau; một màu có thể lặp ở 2 kho khác nhau.
 */
export const VEHICLE_PALETTE = [
  "#2563eb", // xanh dương
  "#ea580c", // cam
  "#16a34a", // xanh lá
  "#db2777", // hồng
  "#7c3aed", // tím
  "#0891b2", // xanh ngọc
  "#ca8a04", // vàng nghệ
  "#dc2626", // đỏ
  "#16a34a", // xanh lá
  "#2563eb", // xanh dương
  "#c026d3", // tím hồng
  "#92400e", // nâu
];

/** Màu chọn nhanh ở tab Cấu hình (không lặp) */
export const VEHICLE_SWATCHES = [...new Set(VEHICLE_PALETTE)];

/** Màu xe trên bản đồ: màu đã cấu hình, không có thì màu mặc định theo id */
export const vehicleMapColor = (
  vehicleId: number,
  color: string | null | undefined,
) =>
  color ||
  VEHICLE_PALETTE[(Math.max(1, vehicleId) - 1) % VEHICLE_PALETTE.length];
