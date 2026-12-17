export interface PermissionDef {
  resource: string;
  action: string;
}

export interface RoutePermission {
  path: string;
  permission: PermissionDef;
  label: string;
  icon?: string;
}

export interface NavSection {
  key: string;
  label: string;
  permission?: PermissionDef;
  items: NavItem[];
}

export interface NavItem {
  key: string;
  label: string;
  href: string;
  permission: PermissionDef | PermissionDef[];
}

export const ROUTE_PERMISSIONS: Record<
  string,
  PermissionDef | PermissionDef[]
> = {
  "/san-pham/danh-sach": { resource: "products", action: "view" },
  "/san-pham/thiet-lap-gia": { resource: "price_books", action: "view" },
  "/san-pham/chuyen-hang": { resource: "transfers", action: "view" },
  "/san-pham/du-kien-chuyen-kho": [
    { resource: "transfer_planning", action: "view" },
    { resource: "transfers", action: "view" },
  ],
  "/san-pham/kiem-hang-loai-b": {
    resource: "stock_condition_transfers",
    action: "view",
  },
  "/san-pham/kiem-hang-khuyen-mai": {
    resource: "stock_condition_transfers",
    action: "view",
  },
  "/san-pham/chuyen-loai-ton": {
    resource: "stock_condition_transfers",
    action: "view",
  },
  "/san-pham/chat-luong-hang-hoa": {
    resource: "product_quality",
    action: "view",
  },
  "/san-pham/bang-gia-san-pham-moi": {
    resource: "new_product_price",
    action: "view",
  },
  "/san-pham/thay-doi-gia": { resource: "price_change", action: "view" },
  "/san-pham/san-xuat": { resource: "productions", action: "view" },
  "/san-pham/nha-san-xuat": { resource: "productions", action: "view" },
  "/san-pham/pha-che": { resource: "recipes", action: "view" },
  "/san-pham/xuat-huy": { resource: "destructions", action: "view" },
  "/san-pham/xuat-dung-noi-bo": { resource: "internal-use", action: "view" },
  "/san-pham/nha-cung-cap": { resource: "suppliers", action: "view" },
  "/san-pham/nha-may": { resource: "factories", action: "view" },
  "/san-pham/nha-may/bien-dong-gia": {
    resource: "factories",
    action: "view",
  },
  "/san-pham/dat-hang-nhap": { resource: "order_suppliers", action: "view" },
  "/san-pham/dat-hang-nhap-chi-tiet": {
    resource: "order_suppliers",
    action: "view",
  },
  "/san-pham/nhap-hang": { resource: "purchase_orders", action: "view" },
  "/san-pham/ghep-xe": { resource: "vehicle_shipments", action: "view" },
  "/san-pham/tra-hang-nhap": { resource: "supplier_returns", action: "view" },
  "/san-pham/du-kien-dat-hang": {
    resource: "purchasing_planning",
    action: "view",
  },
  "/don-hang/dat-hang": { resource: "orders", action: "view" },
  "/don-hang/ky-gui": { resource: "consignments", action: "view" },
  "/don-hang/hoa-don": { resource: "invoices", action: "view" },
  "/don-hang/hoa-don-vat": { resource: "vat_invoices", action: "view" },
  "/don-hang/tra-hang": { resource: "invoices", action: "view" },
  "/don-hang/can-tru-cong-no": { resource: "return_orders", action: "view" },
  "/don-hang/bao-don": { resource: "packing_slips", action: "view" },
  "/don-hang/tracking": { resource: "vehicle_tracking", action: "view" },
  "/khach-hang/khuyen-mai": { resource: "promotions", action: "view" },
  "/khach-hang/demand-oem": { resource: "customer_demand", action: "view" },
  "/khach-hang/hop-dong": { resource: "contracts", action: "view" },
  "/khach-hang/bao-gia/new": { resource: "quotes", action: "create" },
  "/khach-hang/bao-gia": { resource: "quotes", action: "view" },
  "/khach-hang/theo-doi-cong-no": { resource: "debt_tracking", action: "view" },
  "/khach-hang/chanh-xe": { resource: "carriers", action: "view" },
  "/khach-hang/lead/form": { resource: "leads", action: "update" },
  "/khach-hang/lead": { resource: "leads", action: "view" },
  "/khach-hang": { resource: "customers", action: "view" },
  "/so-quy": { resource: "cash_flows", action: "view" },
  "/tai-chinh/so-quy": { resource: "cash_flows", action: "view" },
  "/tai-chinh/tai-chinh-noi-bo": {
    resource: "internal_finance",
    action: "view",
  },
  "/tai-chinh/tien-mat-kho": { resource: "warehouse_cash", action: "view" },
  "/tai-chinh/phieu-chi-kho": [
    { resource: "warehouse_expense", action: "view" },
  ],
  "/tai-chinh/quy-noi-bo": [{ resource: "internal_fund", action: "view" }],
  "/tai-chinh/approval-tuan": { resource: "weekly_approval", action: "view" },
  "/tai-chinh/don-lark-approval": {
    resource: "lark_approval",
    action: "view",
  },
  "/tai-chinh/tam-ung-luong": {
    resource: "salary_advance",
    action: "view",
  },
  "/tai-chinh/xe-co": [
    { resource: "vehicles", action: "view" },
    { resource: "vehicles", action: "create" },
  ],
  "/tai-chinh/tien-ung-xang": { resource: "vehicles", action: "view" },
  "/tai-chinh/bien-dong-so-du": { resource: "sepay", action: "view" },
  "/tai-chinh/so-quy-misa": { resource: "cashflows_misa", action: "view" },
  "/ban-hang": [
    { resource: "orders", action: "create" },
    { resource: "invoices", action: "create" },
  ],
  "/cai-dat/nguoi-dung": { resource: "users", action: "view" },
  "/cai-dat/vai-tro": { resource: "roles", action: "view" },
  "/cai-dat/chi-nhanh": { resource: "branches", action: "view" },
  "/cai-dat/so-quy": { resource: "bank_accounts", action: "view" },
  "/cai-dat/lich-su": { resource: "audit_logs", action: "view" },
  "/cai-dat/tich-hop-api": { resource: "public_api", action: "manage" },
  "/cai-dat/smax": { resource: "settings", action: "update" },
  "/cai-dat/phan-tich-tin-nhan": { resource: "message_intel", action: "view" },
  "/cai-dat/ung-dung-salo": { resource: "salo", action: "update" },
  "/cai-dat/misa-tai-khoan-ngan-hang": {
    resource: "misa_settings",
    action: "edit",
  },
  "/san-pham/kiem-kho": { resource: "stock_audits", action: "view" },
  "/cai-dat/in-an": { resource: "print_templates", action: "view" },
  "/cai-dat/mau-bao-gia": { resource: "quote_templates", action: "view" },
  "/tro-ly": { resource: "ai_assistant", action: "use" },
};

export const NAV_CONFIG: NavSection[] = [
  {
    key: "overview",
    label: "Tổng quan",
    items: [],
  },
  {
    key: "products",
    label: "Hàng hóa",
    items: [
      {
        key: "product-list",
        label: "Danh sách hàng hóa",
        href: "/san-pham/danh-sach",
        permission: { resource: "products", action: "view" },
      },
      {
        key: "price-setup",
        label: "Thiết lập giá",
        href: "/san-pham/thiet-lap-gia",
        permission: { resource: "price_books", action: "view" },
      },
      {
        key: "transfers",
        label: "Chuyển hàng",
        href: "/san-pham/chuyen-hang",
        permission: { resource: "transfers", action: "view" },
      },
      {
        key: "transfer-planning",
        label: "Dự kiến chuyển kho",
        href: "/san-pham/du-kien-chuyen-kho",
        permission: [
          { resource: "transfer_planning", action: "view" },
          { resource: "transfers", action: "view" },
        ],
      },
      {
        key: "product-quality",
        label: "Chất lượng hàng hóa",
        href: "/san-pham/chat-luong-hang-hoa",
        permission: { resource: "product_quality", action: "view" },
      },
      {
        key: "new-product-price",
        label: "Bảng giá sản phẩm mới",
        href: "/san-pham/bang-gia-san-pham-moi",
        permission: { resource: "new_product_price", action: "view" },
      },
      {
        key: "price-change",
        label: "Thay đổi giá sản phẩm",
        href: "/san-pham/thay-doi-gia",
        permission: { resource: "price_change", action: "view" },
      },
      {
        key: "productions",
        label: "Sản xuất",
        href: "/san-pham/san-xuat",
        permission: { resource: "productions", action: "view" },
      },
      {
        key: "recipes",
        label: "Công thức pha chế",
        href: "/san-pham/pha-che",
        permission: { resource: "recipes", action: "view" },
      },
      {
        key: "destructions",
        label: "Xuất hủy",
        href: "/san-pham/xuat-huy",
        permission: { resource: "destructions", action: "view" },
      },
      {
        key: "internal-use",
        label: "Xuất dùng nội bộ",
        href: "/san-pham/xuat-dung-noi-bo",
        permission: { resource: "internal-use", action: "view" },
      },
      {
        key: "suppliers",
        label: "Nhà cung cấp",
        href: "/san-pham/nha-cung-cap",
        permission: { resource: "suppliers", action: "view" },
      },
      {
        key: "factories",
        label: "Nhà máy",
        href: "/san-pham/nha-may",
        permission: { resource: "factories", action: "view" },
      },
      {
        key: "manufacturers",
        label: "Nhà sản xuất",
        href: "/san-pham/nha-san-xuat",
        permission: { resource: "productions", action: "view" },
      },
      {
        key: "factory-price-trend",
        label: "Biến động giá nhà máy",
        href: "/san-pham/nha-may/bien-dong-gia",
        permission: { resource: "factories", action: "view" },
      },
      {
        key: "order-suppliers",
        label: "Đặt hàng nhập",
        href: "/san-pham/dat-hang-nhap",
        permission: { resource: "order_suppliers", action: "view" },
      },
      {
        key: "order-suppliers-detail",
        label: "Đặt hàng nhập chi tiết",
        href: "/san-pham/dat-hang-nhap-chi-tiet",
        permission: { resource: "order_suppliers", action: "view" },
      },
      {
        key: "purchase-orders",
        label: "Nhập hàng",
        href: "/san-pham/nhap-hang",
        permission: { resource: "purchase_orders", action: "view" },
      },
      {
        key: "vehicle-shipments",
        label: "Ghép xe",
        href: "/san-pham/ghep-xe",
        permission: { resource: "vehicle_shipments", action: "view" },
      },
      {
        key: "supplier-returns",
        label: "Trả hàng nhập",
        href: "/san-pham/tra-hang-nhap",
        permission: { resource: "supplier_returns", action: "view" },
      },
      {
        key: "purchasing-planning",
        label: "Dự kiến đặt hàng",
        href: "/san-pham/du-kien-dat-hang",
        permission: { resource: "purchasing_planning", action: "view" },
      },
    ],
  },
  {
    key: "orders",
    label: "Đơn hàng",
    items: [
      {
        key: "dat-hang",
        label: "Đặt hàng",
        href: "/don-hang/dat-hang",
        permission: { resource: "orders", action: "view" },
      },
      {
        key: "ky-gui",
        label: "Ký gửi",
        href: "/don-hang/ky-gui",
        permission: { resource: "consignments", action: "view" },
      },
      {
        key: "hoa-don",
        label: "Hóa đơn",
        href: "/don-hang/hoa-don",
        permission: { resource: "invoices", action: "view" },
      },
      {
        key: "hoa-don-vat",
        label: "Hóa đơn VAT",
        href: "/don-hang/hoa-don-vat",
        permission: { resource: "vat_invoices", action: "view" },
      },
      {
        key: "tra-hang",
        label: "Trả hàng",
        href: "/don-hang/tra-hang",
        permission: { resource: "invoices", action: "view" },
      },
      {
        key: "can-tru-cong-no",
        label: "Cấn trừ công nợ",
        href: "/don-hang/can-tru-cong-no",
        permission: { resource: "return_orders", action: "view" },
      },
      {
        key: "bao-don",
        label: "Báo đơn",
        href: "/don-hang/bao-don",
        permission: { resource: "packing_slips", action: "view" },
      },
      {
        key: "tracking",
        label: "Tracking",
        href: "/don-hang/tracking",
        permission: { resource: "vehicle_tracking", action: "view" },
      },
    ],
  },
  {
    key: "customers",
    label: "Khách hàng",
    items: [
      {
        key: "customer-list",
        label: "Khách hàng",
        href: "/khach-hang",
        permission: { resource: "customers", action: "view" },
      },
      {
        key: "promotions",
        label: "Khuyến mãi",
        href: "/khach-hang/khuyen-mai",
        permission: { resource: "promotions", action: "view" },
      },
      {
        key: "customer-demand",
        label: "Demand khách hàng (OEM/đặt hộ)",
        href: "/khach-hang/demand-oem",
        permission: { resource: "customer_demand", action: "view" },
      },
      {
        key: "contracts",
        label: "Hợp đồng",
        href: "/khach-hang/hop-dong",
        permission: { resource: "contracts", action: "view" },
      },
      {
        key: "quotes",
        label: "Báo giá",
        href: "/khach-hang/bao-gia",
        permission: { resource: "quotes", action: "view" },
      },
      {
        key: "debt-tracking",
        label: "Theo dõi công nợ",
        href: "/khach-hang/theo-doi-cong-no",
        permission: { resource: "debt_tracking", action: "view" },
      },
      {
        key: "carriers",
        label: "Chành xe",
        href: "/khach-hang/chanh-xe",
        permission: { resource: "carriers", action: "view" },
      },
    ],
  },
  {
    key: "cashflows",
    label: "Tài chính",
    items: [
      {
        key: "cashflow-list",
        label: "Sổ quỹ",
        href: "/tai-chinh/so-quy",
        permission: { resource: "cash_flows", action: "view" },
      },
      {
        key: "internal-finance",
        label: "Tài chính nội bộ",
        href: "/tai-chinh/tai-chinh-noi-bo",
        permission: { resource: "internal_finance", action: "view" },
      },
      {
        key: "warehouse-cash",
        label: "Tiền mặt kho",
        href: "/tai-chinh/tien-mat-kho",
        permission: { resource: "warehouse_cash", action: "view" },
      },
      {
        key: "warehouse-expense",
        label: "Phiếu chi kho",
        href: "/tai-chinh/phieu-chi-kho",
        permission: [{ resource: "warehouse_expense", action: "view" }],
      },
      {
        key: "internal-fund",
        label: "Quỹ nội bộ",
        href: "/tai-chinh/quy-noi-bo",
        permission: [{ resource: "internal_fund", action: "view" }],
      },
      {
        key: "internal-finance-weekly-approvals",
        label: "Approval tuần",
        href: "/tai-chinh/approval-tuan",
        permission: { resource: "weekly_approval", action: "view" },
      },
      {
        key: "lark-approvals",
        label: "Đơn Lark Approval",
        href: "/tai-chinh/don-lark-approval",
        permission: { resource: "lark_approval", action: "view" },
      },
      {
        key: "salary-advances",
        label: "Tạm ứng lương",
        href: "/tai-chinh/tam-ung-luong",
        permission: { resource: "salary_advance", action: "view" },
      },
      {
        key: "vehicle-finance",
        label: "Xăng dầu & chăm sóc xe",
        href: "/tai-chinh/xe-co",
        permission: [
          { resource: "vehicles", action: "view" },
          { resource: "vehicles", action: "create" },
        ],
      },
      {
        key: "fuel-advance",
        label: "Tiền ứng xăng xe",
        href: "/tai-chinh/tien-ung-xang",
        permission: { resource: "vehicles", action: "view" },
      },
      {
        key: "sepay-transactions",
        label: "Biến động số dư",
        href: "/tai-chinh/bien-dong-so-du",
        permission: { resource: "sepay", action: "view" },
      },
      {
        key: "cashflows-misa",
        label: "Sổ quỹ Misa",
        href: "/tai-chinh/so-quy-misa",
        permission: { resource: "cashflows_misa", action: "view" },
      },
    ],
  },
];

export const POS_ACTIONS: NavItem[] = [
  {
    key: "create-order",
    label: "Tạo đơn hàng",
    href: "/ban-hang?type=order",
    permission: { resource: "orders", action: "create" },
  },
  {
    key: "create-invoice",
    label: "Tạo hóa đơn",
    href: "/ban-hang?type=invoice",
    permission: { resource: "invoices", action: "create" },
  },
];

export function getRoutePermission(
  path: string,
): PermissionDef | PermissionDef[] | null {
  if (ROUTE_PERMISSIONS[path]) return ROUTE_PERMISSIONS[path];
  const match = Object.entries(ROUTE_PERMISSIONS).find(([route]) =>
    path.startsWith(route),
  );
  return match ? match[1] : null;
}
