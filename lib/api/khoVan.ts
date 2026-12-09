import { apiClient } from "@/lib/config/api";

/** Báo cáo Kho vận (Báo cáo → Kho vận): `/reports/kho-van`. */
export type DeliveryModeFilter = "direct" | "carrier" | "none";

export type KhoVanQuery = {
  /** YYYY-MM-DD (giờ VN) */
  from: string;
  to: string;
  branchId?: number;
  mode?: DeliveryModeFilter;
  /** Thời gian tạo phiếu (trang Đóng hàng / Loading / Giao hàng), YYYY-MM-DD giờ VN — cần đủ cả hai. */
  slipFrom?: string;
  slipTo?: string;
};

/** Loại phiếu của trang: lọc thời gian tạo phiếu áp cho loại này. */
export type SlipKind = "dong" | "loading" | "delivery";

export type Bucket = { key: string; n: number };

/** Hoá đơn trong kỳ qua 3 phiếu. Thời gian (phút, trung vị) tính từ lúc tạo hoá đơn — hoá đơn sửa tính từ hoá đơn gốc. */
export type Flow = {
  total: number;
  amended: number;
  withDong: number;
  withLoading: number;
  withDelivery: number;
  minutes: {
    invoiceToDong: number | null;
    dongToLoading: number | null;
    invoiceToLoading: number | null;
    loadingToDelivery: number | null;
    invoiceToDelivery: number | null;
  };
  dongAndLoading: number;
  loadingBeforeDong: number;
  loadingAndDelivery: number;
  deliveryBeforeLoading: number;
  direct: number;
  directNoLoading: number;
  onTruck: number;
  dongNoLoading: number;
  sameDay: { base: number; ok: number };
};

export type BranchFlow = {
  branchId: number;
  name: string;
  total: number;
  withDong: number;
  withLoading: number;
  withDelivery: number;
  amended: number;
};

export type Trips = {
  trips: number;
  done: number;
  departed: number;
  departOnTime: number;
  durationMinutes: number | null;
  stops: number;
  arrived: number;
  timed: number;
  onTime: number;
  skipped: number;
  events: {
    delay10: number;
    delay20: number;
    delay30: number;
    offRoute: number;
    dwellTooLong: number;
    offline: number;
    early: number;
  };
};

export type DeliveryCosts = {
  slips: number;
  cancelled: number;
  withImages: number;
  feeGuiBen: number;
  feeGrab: number;
  cuocGuiHang: number;
  cuocNhanHang: number;
  cash: number;
  cashSlips: number;
};

export type LoadingTotals = {
  slips: number;
  cancelled: number;
  vehicles: number;
  withVehicle: number;
  withImages: number;
  avgPackages: number | null;
  avgInvoices: number | null;
};

export type ModeFlow = { mode: DeliveryModeFilter; total: number; withDong: number; withLoading: number; withDelivery: number };

export type KhoVanOverview = {
  range: { from: string; to: string };
  thresholds: { onTruckHours: number; lateMinutes: number; sameDayCutoffHour: number; onTimeToleranceMinutes: number };
  flow: Flow;
  branches: BranchFlow[];
  packageMismatch: { compared: number; mismatch: number };
  trips: Trips;
  costs: DeliveryCosts;
  daily: { day: string; invoices: number; dong: number; loading: number; delivery: number }[];
  loadings: LoadingTotals;
};

export type KhoVanPacking = {
  flow: Flow;
  branches: BranchFlow[];
  slips: { slips: number; cancelled: number; withImages: number; packages: number };
  invoiceToDong: Bucket[];
  dongToLoading: Bucket[];
  byValue: Record<"lt2m" | "lt10m" | "gte10m", { total: number; checked: number }>;
  byCold: Record<"cold" | "normal", { total: number; checked: number }>;
  byHour: { hour: number; n: number }[];
  byPerson: { userId: number; name: string; slips: number; invoices: number; withImages: number }[];
};

export type KhoVanLoading = {
  flow: Flow;
  totals: LoadingTotals;
  trips: Trips;
  stopsPerTrip: number | null;
  byMode: ModeFlow[];
  byHour: { hour: number; n: number }[];
  byVehicle: {
    vehicleId: number;
    label: string;
    branch: string;
    slips: number;
    invoices: number;
    avgPackages: number | null;
    trips: number;
    departed: number;
    departOnTime: number;
  }[];
};

export type KhoVanDelivery = {
  flow: Flow;
  trips: Trips;
  costs: DeliveryCosts;
  packageMismatch: { compared: number; mismatch: number };
  loadingToDelivery: Bucket[];
  slipVsArrive: Bucket[];
  drivers: {
    userId: number;
    name: string;
    branch: string;
    trips: number;
    vehicles: number;
    stops: number;
    arrived: number;
    timed: number;
    onTime: number;
    delay30: number;
    offRoute: number;
    departed: number;
    departOnTime: number;
  }[];
  costsByBranch: { branch: string; slips: number; feeGuiBen: number; feeGrab: number; cuocGuiHang: number; cash: number }[];
  payments: { method: string; slips: number; amount: number }[];
};

export type KhoVanCompliance = {
  flow: Flow;
  weekly: { week: string; total: number; withDong: number; withLoading: number; withDelivery: number }[];
  byMode: ModeFlow[];
  orderByBranch: {
    branch: string;
    total: number;
    dongAndLoading: number;
    loadingBeforeDong: number;
    loadingAndDelivery: number;
    deliveryBeforeLoading: number;
    amended: number;
  }[];
  slips: Record<"dong" | "loading" | "delivery", { slips: number; withImages: number; cancelled: number }>;
};

export type IssueType =
  | "on_truck"
  | "package_mismatch"
  | "direct_no_loading"
  | "loading_before_dong"
  | "amended"
  | "no_dong";

export type IssueRow = {
  invoiceId: number;
  code: string;
  amended: boolean;
  mode: string | null;
  total: number;
  customerCode: string | null;
  customerName: string | null;
  branch: string;
  startedAt: string | null;
  dongAt: string | null;
  loadingAt: string | null;
  deliveryAt: string | null;
  loadingCode: string | null;
  loadingPackages: number | null;
  slipCode: string | null;
  slipPackages: number | null;
};

export type IssueList = { type: IssueType; total: number; page: number; pageSize: number; rows: IssueRow[] };

const base = "/reports/kho-van";

export const khoVanApi = {
  branches: (): Promise<{ id: number; name: string }[]> => apiClient.get(`${base}/branches`),
  overview: (q: KhoVanQuery): Promise<KhoVanOverview> => apiClient.get(`${base}/overview`, q),
  packing: (q: KhoVanQuery): Promise<KhoVanPacking> => apiClient.get(`${base}/packing`, q),
  loading: (q: KhoVanQuery): Promise<KhoVanLoading> => apiClient.get(`${base}/loading`, q),
  delivery: (q: KhoVanQuery): Promise<KhoVanDelivery> => apiClient.get(`${base}/delivery`, q),
  compliance: (q: KhoVanQuery): Promise<KhoVanCompliance> => apiClient.get(`${base}/compliance`, q),
  issues: (
    q: KhoVanQuery & { type: IssueType; slipKind?: SlipKind; page?: number; pageSize?: number },
  ): Promise<IssueList> =>
    apiClient.get(`${base}/issues`, q),
};
