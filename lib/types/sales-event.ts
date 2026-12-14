export interface SalesEventBankAccount {
  id: number;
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

export interface SalesEvent {
  id: number;
  name: string;
  customerId: number;
  branchId: number;
  transferIds: number[];
  bankAccountId: number | null;
  isActive: boolean;
  note: string | null;
  createdAt: string;
  customer: { id: number; code: string | null; name: string };
  branch: { id: number; name: string };
  bankAccount: SalesEventBankAccount | null;
  transfers: SalesEventTransferRef[];
  _count: { orders: number; invoices: number };
}

/** Sự kiện đang bật của (khách, chi nhánh) — dùng ở trang bán hàng. */
export interface ActiveSalesEvent {
  id: number;
  name: string;
  customerId: number;
  branchId: number;
  transferIds: number[];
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
  bankAccountId: number | null;
  isActive: boolean;
  note: string | null;
}
