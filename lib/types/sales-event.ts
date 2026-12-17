export interface SalesEventBankAccount {
  /** null = TK nhập tay (không có trong POS) */
  id: number | null;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface SalesEventTransferRef {
  id: number;
  code: string;
  fromBranchName: string;
  receivedDate: string | null;
  status: number;
}

/** Hóa đơn làm hàng nguồn của sự kiện. */
export interface SalesEventInvoiceRef {
  id: number;
  code: string;
  status: number;
  purchaseDate: string;
  customer: { name: string } | null;
  branch: { name: string } | null;
}

export interface SalesEventInvoiceOption extends SalesEventInvoiceRef {
  _count: { details: number };
}

export interface SalesEvent {
  id: number;
  name: string;
  customerId: number;
  branchId: number;
  transferIds: number[];
  invoiceIds: number[];
  bankAccountId: number | null;
  /** TK QR nhập tay (dùng khi bankAccountId trống) */
  qrBankCode: string | null;
  qrBankName: string | null;
  qrAccountNumber: string | null;
  qrAccountHolder: string | null;
  isActive: boolean;
  note: string | null;
  createdAt: string;
  customer: { id: number; code: string | null; name: string; isActive: boolean };
  branch: { id: number; name: string; isActive: boolean };
  bankAccount: SalesEventBankAccount | null;
  transfers: SalesEventTransferRef[];
  invoices: SalesEventInvoiceRef[];
  /** TK QR đang dùng: TK trong POS hoặc TK nhập tay */
  qrAccount: SalesEventBankAccount | null;
  _count: { orders: number; invoices: number };
}

/** Sự kiện đang bật của (khách, chi nhánh) — dùng ở trang bán hàng. */
export interface ActiveSalesEvent {
  id: number;
  name: string;
  customerId: number;
  branchId: number;
  transferIds: number[];
  invoiceIds: number[];
  /** TK QR đang dùng (TK trong POS hoặc TK nhập tay) */
  bankAccount: SalesEventBankAccount | null;
}

export interface SalesEventStockRow {
  productId: number;
  productCode: string;
  productName: string;
  received: number;
  sold: number;
  reserved: number;
  remaining: number;
}

export interface SalesEventTransferOption {
  id: number;
  code: string;
  fromBranchName: string;
  toBranchName: string;
  receivedDate: string | null;
  _count: { details: number };
}

export interface SalesEventInput {
  name: string;
  customerId: number;
  branchId: number;
  transferIds: number[];
  invoiceIds: number[];
  bankAccountId: number | null;
  qrBankCode: string | null;
  qrBankName: string | null;
  qrAccountNumber: string | null;
  qrAccountHolder: string | null;
  isActive: boolean;
  note: string | null;
}
