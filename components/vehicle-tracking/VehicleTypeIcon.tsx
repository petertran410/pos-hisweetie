import { useState } from "react";
import { vehicleTypeIcon } from "@/lib/vehicle-tracking/vehicle-icons";

/**
 * Ô tròn màu xe + icon loại xe (danh sách đội xe, cấu hình). Có `person` (người tạo phiếu loading của chuyến) →
 * hiện avatar người đó (chưa có ảnh / ảnh lỗi → chữ cái đầu tên), vẫn giữ viền màu xe để khớp với bản đồ.
 */
export function VehicleTypeIcon({
  vehicleType,
  color,
  size = 28,
  title,
  person,
}: {
  vehicleType: string;
  color: string;
  size?: number;
  title?: string;
  person?: { name: string; avatar: string | null } | null;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  if (person) {
    const img =
      person.avatar && person.avatar !== broken ? person.avatar : null;
    return (
      <span
        className="vt-type-icon vt-person-icon"
        title={title ?? `Người tạo phiếu loading: ${person.name}`}
        style={{ background: color, width: size, height: size }}
      >
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={person.name} onError={() => setBroken(img)} />
        ) : (
          <span style={{ fontSize: size * 0.4 }}>
            {person.name.trim().charAt(0).toUpperCase()}
          </span>
        )}
      </span>
    );
  }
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
