"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const SUFFIX = "Hisweetie";

/**
 * Bản đồ tiền tố route -> tiêu đề tab.
 * Sắp xếp từ cụ thể (dài) đến tổng quát (ngắn) để khớp prefix chính xác.
 */
const TITLE_MAP: Array<{ prefix: string; title: string }> = [
  // Bán hàng
  { prefix: "/ban-hang", title: "Bán hàng" },
  { prefix: "/tro-ly", title: "Trợ lý AI" },
  { prefix: "/chia-se-tro-ly", title: "Hội thoại được chia sẻ" },

  // Đơn hàng
  { prefix: "/don-hang/dat-hang", title: "Đặt hàng" },
  { prefix: "/don-hang/hoa-don-vat", title: "Hóa đơn VAT" },
  { prefix: "/don-hang/hoa-don", title: "Hóa đơn" },
  { prefix: "/don-hang/ky-gui", title: "Ký gửi" },
  { prefix: "/don-hang/tra-hang", title: "Trả hàng" },
  { prefix: "/don-hang/can-tru-cong-no", title: "Cấn trừ công nợ" },
  { prefix: "/don-hang/bao-don", title: "Báo đơn" },
  { prefix: "/don-hang/tracking", title: "Tracking" },

  // Sản phẩm
  { prefix: "/san-pham/danh-sach", title: "Danh sách hàng hóa" },
  { prefix: "/san-pham/thiet-lap-gia", title: "Thiết lập giá" },
  {
    prefix: "/san-pham/bang-gia-san-pham-moi",
    title: "Bảng giá sản phẩm mới",
  },
  { prefix: "/san-pham/thay-doi-gia", title: "Thay đổi giá sản phẩm" },
  { prefix: "/san-pham/kiem-kho", title: "Kiểm kho" },
  { prefix: "/san-pham/chuyen-loai-ton", title: "Chuyển loại tồn" },
  { prefix: "/san-pham/chat-luong-hang-hoa", title: "Chất lượng hàng hóa" },
  // Hai route cũ — redirect sang /san-pham/chuyen-loai-ton
  { prefix: "/san-pham/kiem-hang-khuyen-mai", title: "Kiểm hàng khuyến mãi" },
  { prefix: "/san-pham/kiem-hang-loai-b", title: "Kiểm hàng loại B" },
  { prefix: "/san-pham/chuyen-hang", title: "Chuyển hàng" },
  { prefix: "/san-pham/du-kien-chuyen-kho", title: "Dự kiến chuyển kho" },
  { prefix: "/san-pham/du-kien-dat-hang", title: "Dự kiến đặt hàng" },
  { prefix: "/san-pham/san-xuat", title: "Sản xuất" },
  { prefix: "/san-pham/xuat-huy", title: "Xuất hủy" },
  { prefix: "/san-pham/xuat-dung-noi-bo", title: "Xuất dùng nội bộ" },
  {
    prefix: "/san-pham/tra-hang-xuat-dung-noi-bo",
    title: "Trả hàng xuất dùng nội bộ",
  },
  { prefix: "/san-pham/nha-cung-cap", title: "Nhà cung cấp" },
  { prefix: "/san-pham/nha-may", title: "Nhà máy" },
  { prefix: "/san-pham/nha-san-xuat", title: "Nhà sản xuất" },
  {
    prefix: "/san-pham/dat-hang-nhap-chi-tiet",
    title: "Đặt hàng nhập chi tiết",
  },
  { prefix: "/san-pham/dat-hang-nhap", title: "Đặt hàng nhập" },
  { prefix: "/san-pham/nhap-hang", title: "Nhập hàng" },
  { prefix: "/san-pham/ghep-xe", title: "Ghép xe" },
  { prefix: "/san-pham/tra-hang-nhap", title: "Trả hàng nhập" },
  { prefix: "/san-pham/pha-che", title: "Công thức pha chế" },

  // Khách hàng
  { prefix: "/khach-hang/khuyen-mai", title: "Khuyến mãi" },
  { prefix: "/khach-hang/demand-oem", title: "Demand khách hàng" },
  { prefix: "/khach-hang/hop-dong", title: "Hợp đồng" },
  { prefix: "/khach-hang/bao-gia", title: "Báo giá" },
  { prefix: "/khach-hang/theo-doi-cong-no", title: "Theo dõi công nợ" },
  { prefix: "/khach-hang/chanh-xe", title: "Chành xe" },
  { prefix: "/khach-hang", title: "Khách hàng" },

  // Tài chính
  { prefix: "/tai-chinh/tai-chinh-noi-bo", title: "Tài chính nội bộ" },
  { prefix: "/tai-chinh/tien-mat-kho", title: "Tiền mặt kho" },
  { prefix: "/tai-chinh/phieu-chi-kho", title: "Phiếu chi kho" },
  { prefix: "/tai-chinh/quy-noi-bo", title: "Quỹ nội bộ" },
  { prefix: "/tai-chinh/approval-tuan", title: "Approval tuần" },
  { prefix: "/tai-chinh/tam-ung-luong", title: "Tạm ứng lương" },
  { prefix: "/tai-chinh/tien-ung-xang", title: "Tiền ứng xăng xe" },
  { prefix: "/tai-chinh/don-lark-approval", title: "Đơn Lark Approval" },
  { prefix: "/tai-chinh/xe-co", title: "Xăng dầu & chăm sóc xe" },
  { prefix: "/tai-chinh/so-quy-misa", title: "Sổ quỹ Misa" },
  { prefix: "/tai-chinh/so-quy", title: "Sổ quỹ" },
  { prefix: "/tai-chinh/bien-dong-so-du", title: "Biến động số dư" },
  // Sổ quỹ (route cũ — redirect sang /tai-chinh/so-quy)
  { prefix: "/so-quy", title: "Sổ quỹ" },

  // Báo cáo
  { prefix: "/bao-cao", title: "Báo cáo" },

  // Cài đặt
  { prefix: "/cai-dat/chi-nhanh", title: "Chi nhánh" },
  { prefix: "/cai-dat/dong-bo", title: "Đồng bộ" },
  { prefix: "/cai-dat/in-an", title: "In ấn" },
  { prefix: "/cai-dat/lich-su", title: "Lịch sử" },
  { prefix: "/cai-dat/mau-bao-gia", title: "Mẫu báo giá" },
  {
    prefix: "/cai-dat/misa-tai-khoan-ngan-hang",
    title: "Misa - Tài khoản ngân hàng",
  },
  { prefix: "/cai-dat/nguoi-dung", title: "Người dùng" },
  { prefix: "/cai-dat/so-quy", title: "Sổ quỹ" },
  { prefix: "/cai-dat/tk-ngan-hang-sale", title: "TK ngân hàng sale" },
  { prefix: "/cai-dat/su-kien", title: "Sự kiện bán hàng" },
  { prefix: "/cai-dat/vai-tro", title: "Vai trò" },
  { prefix: "/cai-dat", title: "Cài đặt" },

  // Báo đơn (ngoài dashboard)
  { prefix: "/bao-don/dong-hang", title: "Đóng hàng" },
  { prefix: "/bao-don/giao-hang", title: "Giao hàng" },
  { prefix: "/bao-don/loading", title: "Loading" },
  { prefix: "/bao-don", title: "Báo đơn" },

  // Tạo phiếu kho (ngoài dashboard)
  { prefix: "/phieu-kho/chi-khac", title: "Khoản chi khác" },
  { prefix: "/phieu-kho/tien-mat", title: "Phiếu tiền mặt kho" },
  { prefix: "/phieu-kho/xang-dau", title: "Phiếu xăng dầu" },
  { prefix: "/phieu-kho/cham-soc-xe", title: "Phiếu chăm sóc xe" },
  { prefix: "/phieu-kho", title: "Tạo phiếu kho" },

  // Đăng nhập
  { prefix: "/login", title: "Đăng nhập" },

  // Form thu thập lead công khai
  { prefix: "/f", title: "Đăng ký thông tin" },
];

export function resolveTitle(pathname: string): string | null {
  if (pathname === "/cong-thuc" || pathname.startsWith("/cong-thuc/")) {
    return null;
  }
  const match = TITLE_MAP.find(
    (entry) =>
      pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)
  );
  if (match) return `${match.title} | ${SUFFIX}`;
  if (pathname === "/") return `Tổng quan | ${SUFFIX}`;
  return SUFFIX;
}

/**
 * Cập nhật document.title theo route hiện tại.
 * Vì các page là client component nên không export được `metadata`.
 */
export function PageTitle() {
  const pathname = usePathname();
  // Giữ tiêu đề mong muốn trong ref để observer (gắn 1 lần) luôn đọc
  // được giá trị mới nhất khi route đổi.
  const desiredRef = useRef("");

  // Cập nhật tiêu đề mong muốn + set ngay khi đổi route.
  useEffect(() => {
    desiredRef.current = resolveTitle(pathname) || "";
    if (!desiredRef.current) return;
    if (document.title !== desiredRef.current) {
      document.title = desiredRef.current;
    }
  }, [pathname]);

  // Theo dõi toàn bộ <head>: Next.js metadata có thể đổi text HOẶC thay
  // nguyên thẻ <title> khi soft-navigate (kể cả click lại link cùng route),
  // làm reset về `default`. Observe subtree của <head> để bắt mọi trường hợp
  // rồi khôi phục lại tiêu đề đúng. Observer chỉ gắn 1 lần.
  useEffect(() => {
    const head = document.head;
    if (!head) return;

    const restore = () => {
      if (desiredRef.current && document.title !== desiredRef.current) {
        document.title = desiredRef.current;
      }
    };

    const observer = new MutationObserver(restore);
    observer.observe(head, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, []);

  return null;
}
