"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Users,
  Shield,
  Building2,
  Clock,
  Wallet,
  Printer,
  RefreshCw,
  CreditCard,
  FileSignature,
  KeyRound,
  MonitorSmartphone,
  MessageCircle,
  FileSpreadsheet,
  Bell,
  Sparkles,
  Laptop,
  Fuel,
  CalendarHeart,
  Landmark,
} from "lucide-react";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import "@/app/dashboard.css";

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const menuItems: {
    href: string;
    label: string;
    icon: typeof Users;
    /** Không có → ai đăng nhập cũng thấy. */
    permission?: { resource: string; action: string };
  }[] = [
    {
      href: "/cai-dat/nguoi-dung",
      label: "Người dùng",
      icon: Users,
      permission: { resource: "users", action: "view" },
    },
    {
      href: "/cai-dat/vai-tro",
      label: "Vai trò & Quyền",
      icon: Shield,
      permission: { resource: "roles", action: "view" },
    },
    {
      href: "/cai-dat/chi-nhanh",
      label: "Chi nhánh",
      icon: Building2,
      permission: { resource: "branches", action: "view" },
    },
    {
      href: "/cai-dat/in-an/bien",
      label: "Mẫu in",
      icon: Printer,
      permission: { resource: "print_templates", action: "view" },
    },
    {
      href: "/cai-dat/mau-bao-gia",
      label: "Mẫu báo giá",
      icon: FileSpreadsheet,
      permission: { resource: "quote_templates", action: "view" },
    },
    {
      href: "/cai-dat/so-quy",
      label: "Sổ quỹ",
      icon: Wallet,
      permission: { resource: "bank_accounts", action: "view" },
    },
    {
      href: "/cai-dat/tai-chinh-noi-bo",
      label: "Tài chính nội bộ",
      icon: Fuel,
      permission: { resource: "settings", action: "update" },
    },
    {
      href: "/cai-dat/tk-ngan-hang-sale",
      label: "TK ngân hàng theo sale",
      icon: CreditCard,
      permission: { resource: "bank_accounts", action: "view" },
    },
    {
      href: "/cai-dat/misa-tai-khoan-ngan-hang",
      label: "Misa · TK ngân hàng",
      icon: Landmark,
      permission: { resource: "misa_settings", action: "edit" },
    },
    {
      href: "/cai-dat/su-kien",
      label: "Sự kiện bán hàng",
      icon: CalendarHeart,
      permission: { resource: "settings", action: "update" },
    },
    {
      href: "/cai-dat/nguoi-ky-hop-dong",
      label: "Người ký hợp đồng",
      icon: FileSignature,
      permission: { resource: "contracts", action: "manage_signers" },
    },
    {
      href: "/cai-dat/lich-su",
      label: "Lịch sử thao tác",
      icon: Clock,
      permission: { resource: "audit_logs", action: "view" },
    },
    {
      href: "/cai-dat/tich-hop-api",
      label: "Tích hợp API",
      icon: KeyRound,
      permission: { resource: "public_api", action: "manage" },
    },
    {
      href: "/cai-dat/smax",
      label: "Smax",
      icon: MessageCircle,
      permission: { resource: "settings", action: "update" },
    },
    {
      href: "/cai-dat/phan-tich-tin-nhan",
      label: "Phân tích tin nhắn",
      icon: Sparkles,
      permission: { resource: "message_intel", action: "view" },
    },
    {
      href: "/cai-dat/thong-bao-lark",
      label: "Thông báo Lark",
      icon: Bell,
      permission: { resource: "settings", action: "update" },
    },
    {
      href: "/cai-dat/dong-bo",
      label: "Đồng bộ dữ liệu",
      icon: RefreshCw,
      permission: { resource: "settings", action: "update" },
    },
    {
      href: "/cai-dat/ung-dung-salo",
      label: "Ứng dụng Salo",
      icon: Laptop,
      permission: { resource: "salo", action: "update" },
    },
    {
      href: "/cai-dat/thiet-bi",
      label: "Thiết bị đăng nhập",
      icon: MonitorSmartphone,
    },
  ];

  return (
    <div className="dt-dash flex h-full">
      <div
        className="w-64 shrink-0 border m-4 mr-0 rounded-xl custom-sidebar-scroll bg-white shadow-xl"
        style={{ borderColor: "var(--dt-border)" }}>
        <div
          className="p-4 border-b"
          style={{ borderColor: "var(--dt-border)" }}>
          <h2 className="text-xl font-bold">Cài đặt</h2>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--dt-text-secondary)" }}>
            Quản lý hệ thống
          </p>
        </div>
        <nav className="p-2">
          {menuItems.map((item) => {
            const link = (
              <Link
                key={item.href}
                href={item.href}
                className={`dt-menu-item flex items-center gap-3 px-4 py-3 rounded-lg mb-1 transition-colors ${
                  pathname === item.href
                    ? "bg-brand-soft text-brand font-medium"
                    : ""
                }`}>
                <item.icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
            return item.permission ? (
              <PermissionGate
                key={item.href}
                resource={item.permission.resource}
                action={item.permission.action}>
                {link}
              </PermissionGate>
            ) : (
              link
            );
          })}
        </nav>
      </div>
      <div
        className="flex-1 min-w-0 overflow-auto m-4 border rounded-xl bg-white"
        style={{ borderColor: "var(--dt-border)" }}>
        {children}
      </div>
    </div>
  );
}
