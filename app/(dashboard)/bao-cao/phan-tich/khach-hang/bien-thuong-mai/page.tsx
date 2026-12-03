import { redirect } from "next/navigation";

// Đã gộp vào Phân tích › Kinh Doanh: giữ route cũ để link / bookmark cũ vẫn mở đúng trang.
export default function Page() {
  redirect("/bao-cao/phan-tich/kinh-doanh/khach-hang?tab=bienThuongMai");
}
