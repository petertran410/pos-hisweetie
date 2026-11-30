import { vehicleTypeIcon } from "@/lib/vehicle-tracking/vehicle-icons";

/** Ô tròn màu xe + icon loại xe (danh sách đội xe, cấu hình) */
export function VehicleTypeIcon({
  vehicleType,
  color,
  size = 28,
  title,
}: {
  vehicleType: string;
  color: string;
  size?: number;
  title?: string;
}) {
  return (
    <span
      className="vt-type-icon"
      title={title}
      style={{ background: color, width: size, height: size }}
      // SVG tĩnh trong code (VEHICLE_TYPE_ICON), không có dữ liệu người dùng
      dangerouslySetInnerHTML={{ __html: vehicleTypeIcon(vehicleType) }}
    />
  );
}
