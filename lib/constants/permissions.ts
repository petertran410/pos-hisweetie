export const RESOURCE_LABELS: Record<string, string> = {
  dashboard: "Tổng quan",
  products: "Sản phẩm",
  categories: "Danh mục",
  trademarks: "Thương hiệu",
  price_books: "Bảng giá",
  inventory: "Tồn kho",
  transfers: "Chuyển kho",
  transfer_planning: "Dự kiến chuyển kho",
  productions: "Sản xuất",
  recipes: "Công thức pha chế",
  destructions: "Hủy hàng",
  internal_use: "Xuất dùng nội bộ",
  "internal-use": "Xuất dùng nội bộ",
  "internal-use-purpose": "Mục đích xuất dùng nội bộ",
  "internal-use-returns": "Trả hàng xuất dùng nội bộ",
  orders: "Đơn hàng",
  consignments: "Ký gửi",
  consignment_returns: "Hoàn ký gửi",
  invoices: "Hóa đơn",
  vat_invoices: "Hóa đơn VAT",
  promotions: "Khuyến mãi",
  contracts: "Hợp đồng",
  vehicle_shipments: "Ghép xe",
  customers: "Khách hàng",
  customer_groups: "Nhóm khách hàng",
  customer_demand: "Demand khách hàng",
  customer_demands: "Demand khách hàng",
  quotes: "Báo giá",
  quote_templates: "Mẫu báo giá",
  suppliers: "Nhà cung cấp",
  factories: "Nhà máy",
  order_suppliers: "Đơn đặt NCC",
  purchase_orders: "Nhập hàng",
  supplier_returns: "Trả hàng nhập",
  packing_slips: "Giao hàng",
  packing_hangs: "Đóng hàng",
  packing_loadings: "Loading",
  cash_flows: "Sổ quỹ",
  cashflows_misa: "Sổ quỹ Misa",
  warehouse_cash: "Tiền mặt kho",
  warehouse_expense: "Phiếu chi kho",
  internal_finance: "Tài chính nội bộ",
  weekly_approval: "Approval tuần",
  lark_approval: "Đơn Lark Approval",
  salary_advance: "Tạm ứng lương",
  vpsg_cash: "Quỹ tiền mặt VPSG",
  internal_fund: "Quỹ nội bộ",
  vehicles: "Xe cộ",
  reports: "Báo cáo",
  users: "Người dùng",
  roles: "Vai trò",
  branches: "Chi nhánh",
  audit_logs: "Lịch sử",
  print_templates: "Mẫu in",
  bank_accounts: "Tài khoản ngân hàng",
  return_orders: "Trả hàng",
  debt_offsets: "Cấn trừ công nợ",
  debt_tracking: "Theo dõi công nợ",
  debt_tickets: "Thu hồi nợ",
  stock_audits: "Kiểm kho",
  stock_condition_transfers: "Chuyển loại tồn",
  settings: "Cài đặt hệ thống",
  misa_settings: "Cấu hình Misa",
  smax_chat: "Chat Zalo (Smax)",
  message_intel: "Phân tích tin nhắn (AI)",
  vehicle_tracking: "Tracking xe (giám sát hành trình)",
  carriers: "Chành xe",
  leads: "Lead",
  return_orders_price: "Giá nhập lại trả hàng",
  return_orders_total_prices: "Tổng tiền hàng trả hàng",
  pos_inventory: "Tồn kho (POS)",
  pos_price: "Đơn giá (POS)",
  pos_discount: "Giảm giá (POS)",
  pos_seller: "Người bán (POS)",
  pos_payment: "Thanh toán (POS)",
  note_templates: "Ghi chú có sẵn (POS)",
  units: "Đơn vị tính",
  view_cost_price: "Xem giá vốn",
  view_sale_price: "Xem giá bán",
  view_publication: "Xem thông tin công bố",
  view_profit: "Xem lợi nhuận",
  view_other_staff: "Xem của NV khác",
  view_balance: "Xem số dư",
  view_debt: "Xem công nợ",
  view_price: "Xem giá nhập",
  view_factory_price: "Xem giá nhà máy",
  view_stage_factory: "Xem giai đoạn & nhà máy",
  edit_stage_factory: "Sửa giai đoạn & nhà máy",
  view_factory: "Xem nhà máy",
  assign_factory: "Gắn nhà máy",
  link_misa: "Liên kết Misa",
  purchasing_planning: "Dự kiến đặt hàng",
  product_quality: "Chất lượng hàng hóa",
  new_product_price: "Bảng giá sản phẩm mới",
  price_change: "Thay đổi giá sản phẩm",
  salo: "Ứng dụng Salo (Mac)",
  public_api: "Tích hợp API",
};

export const ACTION_LABELS: Record<string, string> = {
  view: "Xem",
  view_all_branches: "Xem tất cả chi nhánh",
  create: "Tạo mới",
  update: "Chỉnh sửa",
  assign: "Giao hướng xử lý",
  merge: "Gộp",
  delete: "Xóa",
  post: "Lập phiếu thu",
  push: "Đẩy Misa",
  import: "Import dữ liệu",
  export: "Xuất dữ liệu",
  download: "Tải xuống",
  send: "Gửi",
  approve: "Duyệt",
  cancel: "Hủy",
  complete: "Hoàn thành",
  manage: "Quản lý",
  manage_contacts: "Quản lý ID Zalo của khách",
  manage_library: "Quản lý Thư viện Smax",
  manage_quick_replies: "Quản lý tin nhắn nhanh chung",
  prepare: "Tổng hợp tuần",
  submit: "Tạo approval tuần",
  mark_issued: "Đã chi",
  mark_received: "Đã thu",
  check_manager: "Tick Quản lý kho",
  check_accountant: "Tick Kế toán kho",
  create_receipt: "Tạo phiếu thu quỹ",
  transfer: "Chuyển tiền giữa các quỹ",
  submit_approval: "Gửi duyệt",
  adjust: "Điều chỉnh sau chốt sổ",
  confirm_export: "Xác nhận xuất kho",
  confirm_refund: "Xác nhận hoàn tiền",
  print: "In",
  report_delivered: "Báo đơn (Giao thành công)",
  update_finalized: "Sửa HĐ đã giao / hoàn thành",
  update_comments: "Sửa ghi chú",
  update_policy: "Thiết lập kiểu công nợ",
  assign_sale_pic: "Gắn Sale PIC",
  stop_delivery: "Tạo phiếu ngừng đi hàng",
  close_stop_delivery: "Kết thúc phiếu ngừng đi hàng",
  close: "Kết thúc",
  sales: "Báo cáo bán hàng",
  inventory: "Báo cáo tồn kho",
  financial: "Xem báo cáo tài chính",
  customer: "Báo cáo khách hàng",
  lead: "Báo cáo Lead",
  smax: "Báo cáo Smax chat",
  cskh_reorder: "Nhắc khách đặt hàng",
  cskh_reorder_all: "Nhắc khách đặt hàng - xem tất cả & hiệu quả",
  kho_van: "Báo cáo Kho vận",
  analytics_business: "Phân tích - Kinh doanh",
  analytics_management: "Phân tích - Quản trị",
  analytics_customer: "Phân tích - Khách hàng",
  analytics_periodic: "Phân tích - Định kì / Hằng tuần",
  analytics_accounting: "Phân tích - Kế toán",
  analytics_purchasing: "Phân tích - Chuyển kho / Thu mua",
  analytics_inventory: "Phân tích - Tồn kho theo ngày",
  analytics_kpi: "Phân tích - KPI Sale",
  analytics_config: "Phân tích - Sửa cấu hình",
  // ── Báo cáo chi tiết (mỗi loại = 1 quyền, khớp backend reports:*) ──
  eod_synthetic: "Cuối ngày - Tổng hợp",
  eod_document: "Cuối ngày - Bán hàng",
  eod_cashflow: "Cuối ngày - Thu chi",
  eod_product: "Cuối ngày - Hàng hóa",
  sale_time: "Bán hàng - Thời gian",
  sale_profit: "Bán hàng - Lợi nhuận",
  sale_soldby: "Bán hàng - Nhân viên",
  sale_branch: "Bán hàng - Chi nhánh",
  sale_refund: "Bán hàng - Trả hàng",
  product_sale: "Hàng hóa - Bán hàng",
  product_profit: "Hàng hóa - Lợi nhuận",
  product_category: "Hàng hóa - Theo nhóm hàng",
  product_inoutstock: "Hàng hóa - Xuất nhập tồn",
  product_inoutstock_detail: "Hàng hóa - Xuất nhập tồn chi tiết",
  product_byuser: "Hàng hóa - Nhân viên theo hàng bán",
  product_bycustomer: "Hàng hóa - Khách theo hàng bán",
  product_bysupplier: "Hàng hóa - NCC theo hàng nhập",
  product_damage: "Hàng hóa - Xuất hủy",
  customer_sale: "Khách hàng - Bán hàng",
  customer_profit: "Khách hàng - Lợi nhuận",
  customer_product: "Khách hàng - Hàng bán theo khách",
  customer_debt: "Khách hàng - Công nợ",
  supplier_purchase: "Nhà cung cấp - Nhập hàng",
  supplier_byproduct: "Nhà cung cấp - Hàng nhập theo NCC",
  supplier_debt: "Nhà cung cấp - Công nợ",
  supplier_return: "Nhà cung cấp - Trả hàng nhập",
  supplier_info: "Nhà cung cấp - Tổng hợp NCC",
  assign_permissions: "Phân quyền",
  manage_signers: "Quản lý người ký",
  view_cost_price: "Xem giá vốn",
  view_sale_price: "Xem giá bán",
  view_publication: "Xem thông tin công bố",
  edit_publication: "Sửa thông tin công bố",
  view_profit: "Xem lợi nhuận",
  view_other_staff: "Xem dữ liệu NV khác",
  view_balance: "Xem số dư",
  view_debt: "Xem công nợ",
  view_price: "Xem giá nhập",
  view_factory_price: "Xem giá nhà máy",
  view_stage_factory: "Xem giai đoạn & nhà máy",
  edit_stage_factory: "Sửa giai đoạn & nhà máy",
  view_factory: "Xem nhà máy",
  assign_factory: "Gắn nhà máy",
  link_misa: "Liên kết Misa",
  config: "Cấu hình",
  // ── Công thức pha chế (recipes:*) ──
  view_cost: "Xem giá vốn",
  comment: "Bình luận",
  publish: "Xuất bản",
  archive: "Lưu trữ",
  clone: "Nhân bản",
  calculate_cost: "Tính lại giá vốn",
};

export const CATEGORY_ICONS: Record<string, string> = {
  "Sản phẩm": "📦",
  Kho: "🏭",
  "Bán hàng": "🛒",
  "Đơn hàng": "📋",
  "Khách hàng": "👥",
  "Nhà cung cấp": "🏢",
  "Giao hàng": "🚚",
  "Tài chính": "💰",
  "Báo cáo": "📊",
  "Quản trị": "⚙️",
  "Cấu hình": "🔧",
};

// Nhãn quyền riêng theo resource, ưu tiên hơn ACTION_LABELS (dùng chung).
const RESOURCE_ACTION_LABELS: Record<string, string> = {
  "productions:apply_cost": "Áp dụng giá vốn gia công",
  "transfers:view_cost_price": "Xem giá",
  "transfers:push_misa": "Đẩy Misa",
  "internal-use:view_cost_price": "Xem giá",
  "warehouse_expense:cancel": "Hủy phiếu chi",
  "vpsg_cash:view": "Xem giao dịch tài khoản VPSG",
  "vpsg_cash:record": "Ghi vào quỹ VPSG",
  "vpsg_cash:cancel": "Hủy ghi quỹ VPSG",
  "warehouse_expense:request_review": "Ghi chú & tag người xem lại",
  "warehouse_expense:export": "Xuất file Excel",
  "vehicles:export": "Xuất file Excel",
  "vehicle_tracking:force_complete": "Ép hoàn thành chuyến",
  "warehouse_cash:confirm_amount": "Xác nhận số tiền thực nhận",
  // Khách hàng không xóa thật, chỉ ngừng hoạt động (isActive = false)
  "customers:delete": "Ngừng hoạt động",
  // Không có → chỉ xem báo giá mình tạo (Trưởng Bộ Phận Sale có quyền này)
  "quotes:view_all": "Xem báo giá của mọi người",
  "new_product_price:view": "Xem & xử lý bước được giao",
  "new_product_price:create": "Tạo đề xuất",
  "new_product_price:config": "Cấu hình người duyệt & áp dụng giá",
  "new_product_price:import": "Nhập từ Lark",
  "price_change:view": "Xem (kể cả giá vốn) & xử lý bước được giao",
  "price_change:create": "Tạo phiếu thay đổi giá",
  "price_change:config": "Cấu hình người duyệt",
  "salo:update": "Tải app & nhận bản cập nhật",
  "salo:manage": "Tải bản mới lên",
  "public_api:manage": "Quản lý client, quyền, nhật ký & webhook",
  "cashflows_misa:delete": "Xóa chứng từ Misa",
  "misa_settings:edit": "Sửa tài khoản ngân hàng Misa",
};

/** Nhãn action, có xét nhãn riêng theo resource (RESOURCE_ACTION_LABELS). */
export function getActionLabel(resource: string, action: string): string {
  return (
    RESOURCE_ACTION_LABELS[`${resource}:${action}`] ||
    ACTION_LABELS[action] ||
    action
  );
}

export function getPermissionLabel(resource: string, action: string): string {
  // Báo cáo: action đã là nhãn đầy đủ (vd "Bán hàng - Lợi nhuận") nên trả
  // thẳng, không ghép thêm "Báo cáo" để tránh lặp chữ.
  if (resource === "reports") {
    return ACTION_LABELS[action] || action;
  }
  const resourceLabel = RESOURCE_LABELS[resource] || resource;
  const actionLabel = getActionLabel(resource, action);
  return `${actionLabel} ${resourceLabel}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cây phân quyền BÁO CÁO 2 cấp (tham khảo KiotViet).
// Toàn bộ quyền báo cáo có resource = "reports". Để dựng cây 2 cấp
// (category "Báo cáo" → nhóm con → từng loại), ta coi mỗi nhóm con như một
// "pseudo-resource" (groupKey) suy ra từ tiền tố action.
// ─────────────────────────────────────────────────────────────────────────────

export interface ReportSubgroup {
  key: string; // pseudo-resource key, vd "reports_eod"
  label: string; // nhãn nhóm con hiển thị
  actions: string[]; // các action thuộc nhóm (thứ tự hiển thị lá)
}

// Thứ tự nhóm + lá khớp cây KiotViet trong ảnh.
export const REPORT_SUBGROUPS: ReportSubgroup[] = [
  {
    key: "reports_eod",
    label: "Báo cáo cuối ngày",
    actions: [
      "eod_document",
      "eod_cashflow",
      "eod_product",
      "eod_synthetic",
      "export_eod",
    ],
  },
  {
    key: "reports_sale",
    label: "Báo cáo bán hàng",
    actions: [
      "sale_time",
      "sale_profit",
      "sale_refund",
      "sale_branch",
      "sale_soldby",
      "export_sale",
    ],
  },
  {
    key: "reports_product",
    label: "Báo cáo hàng hóa",
    actions: [
      "product_sale",
      "product_profit",
      "product_category",
      "product_inoutstock",
      "product_inoutstock_detail",
      "product_byuser",
      "product_bycustomer",
      "product_bysupplier",
      "product_damage",
      "export_product",
    ],
  },
  {
    key: "reports_customer",
    label: "Báo cáo khách hàng",
    actions: [
      "customer_sale",
      "customer_profit",
      "customer_product",
      "customer_debt",
      "export_customer",
    ],
  },
  {
    key: "reports_supplier",
    label: "Báo cáo nhà cung cấp",
    actions: [
      "supplier_purchase",
      "supplier_byproduct",
      "supplier_debt",
      "supplier_return",
      "supplier_info",
      "export_supplier",
    ],
  },
  {
    key: "reports_lead",
    label: "Báo cáo Lead",
    actions: ["lead"],
  },
  {
    key: "reports_smax",
    label: "Báo cáo Smax chat",
    actions: ["smax"],
  },
  {
    key: "reports_cskh",
    label: "Báo cáo CSKH",
    actions: ["cskh_reorder", "cskh_reorder_all"],
  },
  {
    key: "reports_kho_van",
    label: "Báo cáo Kho vận",
    actions: ["kho_van"],
  },
  {
    key: "reports_financial",
    label: "Báo cáo tài chính",
    actions: ["financial", "export_financial"],
  },
  {
    key: "reports_analytics",
    label: "Báo cáo phân tích",
    actions: [
      "analytics_business",
      "analytics_management",
      "analytics_customer",
      "analytics_periodic",
      "analytics_accounting",
      "analytics_purchasing",
      "analytics_inventory",
      "analytics_kpi",
      "analytics_config",
    ],
  },
];

// action → groupKey
export const REPORT_ACTION_TO_SUBGROUP: Record<string, string> =
  REPORT_SUBGROUPS.reduce(
    (acc, g) => {
      g.actions.forEach((a) => (acc[a] = g.key));
      return acc;
    },
    {} as Record<string, string>,
  );

// groupKey → label
export const REPORT_SUBGROUP_LABELS: Record<string, string> =
  REPORT_SUBGROUPS.reduce(
    (acc, g) => {
      acc[g.key] = g.label;
      return acc;
    },
    {} as Record<string, string>,
  );

// groupKey → thứ tự (để sắp xếp)
export const REPORT_SUBGROUP_ORDER: Record<string, number> =
  REPORT_SUBGROUPS.reduce(
    (acc, g, i) => {
      acc[g.key] = i;
      return acc;
    },
    {} as Record<string, number>,
  );

// Nhãn ngắn cho LÁ trong cây (chỉ tên loại báo cáo, không lặp tên nhóm).
export const REPORT_LEAF_LABELS: Record<string, string> = {
  eod_synthetic: "Tổng hợp",
  eod_document: "Bán hàng",
  eod_cashflow: "Thu chi",
  eod_product: "Hàng hóa",
  sale_time: "Thời gian",
  sale_profit: "Lợi nhuận",
  sale_soldby: "Nhân viên",
  sale_branch: "Chi nhánh",
  sale_refund: "Trả hàng",
  product_sale: "Bán hàng",
  product_profit: "Lợi nhuận",
  product_category: "Theo nhóm hàng",
  product_inoutstock: "Xuất nhập tồn",
  product_inoutstock_detail: "Xuất nhập tồn chi tiết",
  product_byuser: "Nhân viên theo hàng bán",
  product_bycustomer: "Khách theo hàng bán",
  product_bysupplier: "Nhà cung cấp theo hàng nhập",
  product_damage: "Xuất hủy",
  customer_sale: "Bán hàng",
  customer_profit: "Lợi nhuận",
  customer_product: "Hàng bán theo khách",
  customer_debt: "Công nợ",
  supplier_purchase: "Nhập hàng",
  supplier_byproduct: "Hàng nhập theo NCC",
  supplier_debt: "Công nợ",
  supplier_return: "Trả hàng nhập",
  supplier_info: "Tổng hợp NCC",
  financial: "Xem báo cáo tài chính",
  lead: "Xem báo cáo Lead",
  smax: "Xem báo cáo Smax chat",
  cskh_reorder: "Nhắc khách đặt hàng (khách mình phụ trách)",
  cskh_reorder_all: "Xem tất cả khách, nhóm đối chứng & hiệu quả",
  kho_van: "Xem báo cáo Kho vận (đóng hàng, loading, giao hàng)",
  // Quyền xuất Excel theo nhóm.
  export_eod: "Xuất Excel",
  export_sale: "Xuất Excel",
  export_product: "Xuất Excel",
  export_customer: "Xuất Excel",
  export_supplier: "Xuất Excel",
  export_financial: "Xuất Excel",
  analytics_business: "Kinh doanh",
  analytics_management: "Quản trị",
  analytics_customer: "Khách hàng",
  analytics_periodic: "Định kì / Hằng tuần",
  analytics_accounting: "Kế toán",
  analytics_purchasing: "Chuyển kho / Thu mua",
  analytics_inventory: "Tồn kho theo ngày (xem + xuất Excel)",
  analytics_kpi: "KPI Sale",
  analytics_config: "Sửa cấu hình",
};

// Quyền báo cáo CŨ (thô) cần ẩn khỏi UI cây (không xóa DB).
// reports:financial KHÔNG nằm đây vì là quyền mới của nhóm Tài chính.
export const LEGACY_REPORT_ACTIONS = ["sales", "inventory", "customer"];

/**
 * Quy resource thực của 1 permission về groupKey để dựng cây.
 * - reports + action mới → groupKey nhóm con (reports_eod, reports_sale...).
 * - các resource khác → giữ nguyên resource.
 * Trả null nếu là quyền cần ẩn (legacy reports).
 */
export function getPermGroupKey(
  resource: string,
  action: string,
): string | null {
  if (resource !== "reports") return resource;
  if (LEGACY_REPORT_ACTIONS.includes(action)) return null;
  return REPORT_ACTION_TO_SUBGROUP[action] || "reports";
}

/** Nhãn header nhóm con. Report subgroup → tiếng Việt; resource thường → tra
 * RESOURCE_LABELS; không có thì mới giữ nguyên key. */
export function getPermGroupLabel(groupKey: string): string {
  return (
    REPORT_SUBGROUP_LABELS[groupKey] || RESOURCE_LABELS[groupKey] || groupKey
  );
}

/** Nhãn lá trong cây. Report → nhãn ngắn; khác → giữ hành vi cũ. */
export function getPermLeafLabel(resource: string, action: string): string {
  if (resource === "reports") {
    return REPORT_LEAF_LABELS[action] || ACTION_LABELS[action] || action;
  }
  return getActionLabel(resource, action);
}

/**
 * Sắp xếp các entry [groupKey, perms] cho hiển thị:
 * - resource non-report (vd dashboard) lên đầu, giữ thứ tự gốc.
 * - report subgroup theo REPORT_SUBGROUP_ORDER.
 */
export function orderReportEntries(
  entries: [string, unknown][],
): [string, unknown][] {
  return [...entries].sort((a, b) => {
    const ao = REPORT_SUBGROUP_ORDER[a[0]];
    const bo = REPORT_SUBGROUP_ORDER[b[0]];
    const aIsReport = ao !== undefined;
    const bIsReport = bo !== undefined;
    if (aIsReport && bIsReport) return ao - bo;
    if (aIsReport) return 1; // report subgroup xuống sau
    if (bIsReport) return -1;
    return 0; // giữ nguyên thứ tự với non-report
  });
}
