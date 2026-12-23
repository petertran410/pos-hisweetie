// Danh sách báo cáo Phân tích (thay các report Power BI) và các trang con.
// Quản Trị, Khách Hàng và Định Kì đã gộp vào Kinh Doanh (route cũ chuyển hướng sang trang / tab mới).
// Route: /bao-cao/phan-tich/<report.slug>[/<page.slug>] — page.slug "" là trang đầu.
// File này do phần khung quản lý: thêm / đổi trang ở đây, KHÔNG sửa trong từng báo cáo.

export interface AnalyticsPageDef {
  slug: string; // "" = trang gốc của báo cáo
  label: string; // tên trang như Power BI
}

export interface AnalyticsReportDef {
  slug: string;
  label: string;
  perm: string; // quyền xem cả báo cáo
  pages: AnalyticsPageDef[];
}

export const ANALYTICS_REPORTS: AnalyticsReportDef[] = [
  {
    slug: "kinh-doanh",
    label: "Kinh Doanh",
    perm: "reports:analytics_business",
    pages: [
      { slug: "", label: "Tổng Quan" },
      { slug: "bc-dinh-ki", label: "BC Định Kì" },
      { slug: "khach-hang", label: "Khách Hàng" },
      { slug: "san-pham", label: "Sản Phẩm" },
      // Lợi Nhuận cần thêm quyền Phân tích - Quản trị (kiểm trong trang).
      { slug: "loi-nhuan", label: "Lợi Nhuận" },
      { slug: "doi-thu", label: "Đối Thủ" },
    ],
  },
  {
    slug: "hang-tuan",
    label: "Hằng Tuần",
    perm: "reports:analytics_periodic",
    pages: [{ slug: "", label: "Kết Quả Hàng Tuần" }],
  },
  {
    slug: "kpi-sale",
    label: "KPI Sale",
    perm: "reports:analytics_kpi",
    pages: [
      { slug: "", label: "Sale Income" },
      { slug: "theo-ngay", label: "Theo Ngày" },
      { slug: "logic", label: "Logic" },
      { slug: "tpkd", label: "TPKD" },
      { slug: "len-don-ho", label: "Lên Đơn Hộ" },
    ],
  },
  {
    slug: "ke-toan",
    label: "Kế Toán",
    perm: "reports:analytics_accounting",
    pages: [
      { slug: "", label: "Mapping Misa" },
      { slug: "tien-mat-kho", label: "Tiền Mặt - Kho" },
      { slug: "doi-soat", label: "Đối Soát" },
      { slug: "chuyen-hang", label: "Chuyển Hàng" },
    ],
  },
  {
    slug: "chuyen-kho",
    label: "Chuyển Kho",
    perm: "reports:analytics_purchasing",
    pages: [
      { slug: "", label: "Chuyển Kho" },
      { slug: "hang-loai-b", label: "Hàng Loại B" },
    ],
  },
  {
    slug: "thu-mua",
    label: "Thu Mua",
    perm: "reports:analytics_purchasing",
    pages: [
      { slug: "", label: "Tồn Kho" },
      { slug: "nhom-hang", label: "Nhóm Hàng" },
      { slug: "nguon-hang", label: "Nguồn Hàng" },
      { slug: "dat-theo-don", label: "Đặt Theo Đơn" },
    ],
  },
  {
    slug: "ton-kho",
    label: "Tồn Kho Theo Ngày",
    perm: "reports:analytics_inventory",
    pages: [{ slug: "", label: "Tồn Kho Theo Ngày" }],
  },
];

export const ANALYTICS_CONFIG_PERM = "reports:analytics_config";

export function reportHref(report: string, page = ""): string {
  return `/bao-cao/phan-tich/${report}${page ? `/${page}` : ""}`;
}

export function findReport(slug: string): AnalyticsReportDef | undefined {
  return ANALYTICS_REPORTS.find((r) => r.slug === slug);
}
