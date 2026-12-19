"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store/auth";
import { LOGOUT_FAILED_MESSAGE, logout } from "@/lib/auth/session";
import { toast } from "sonner";
import { BranchSelector } from "./BranchSelector";
import { SepayNotificationBell } from "../sepay/SepayNotificationBell";
import { ChatSidebarToggle } from "../chat/ZaloChatSidebar";
import { AiAssistantButton } from "../ai-assistant/AiAssistantButton";
import { PaletteSwitcher } from "./PaletteSwitcher";
import {
  useFilteredPosActions,
  useFilteredSections,
  useFilteredMenuItems,
} from "@/lib/hooks/useCan";
import { ROUTE_PERMISSIONS } from "@/lib/permissions/registry";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import { PermissionGate } from "../permissions/PermissionGate";
import { DeliveryBookingQuick } from "../invoices/DeliveryBookingQuick";
import { ThermalPrinterModal } from "../print-templates/ThermalPrinterModal";
import {
  Menu,
  X,
  ChevronDown,
  Settings,
  LogOut,
  ShoppingCart,
  MonitorSmartphone,
  Truck,
} from "lucide-react";

export function DashboardHeader() {
  const router = useRouter();
  // ── Desktop states (giữ nguyên) ──
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPrinter, setShowPrinter] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  // Menu tài khoản: bấm ra ngoài khung hoặc Esc thì đóng
  useEffect(() => {
    if (!showUserMenu) return;
    const onDown = (e: PointerEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) setShowUserMenu(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowUserMenu(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showUserMenu]);
  // ── Mobile states (thêm mới) ──
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [expandedMobileSection, setExpandedMobileSection] = useState<
    string | null
  >(null);

  const { user } = useAuthStore();
  const posActions = useFilteredPosActions();
  const { anyReport } = useReportAccess();
  // Đặt xe giao hàng nhanh (menu mobile): mọi người dùng
  const [showDeliveryQuick, setShowDeliveryQuick] = useState(false);

  const loggingOut = useRef(false);
  const handleLogout = async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    // Thu hồi refresh token phía server + đăng xuất mọi tab; chỉ báo thành
    // công khi máy chủ xác nhận.
    const toastId = toast.loading("Đang đăng xuất...");
    const revoked = await logout();
    loggingOut.current = false;
    if (revoked) toast.success("Đã đăng xuất", { id: toastId });
    else toast.error(LOGOUT_FAILED_MESSAGE, { id: toastId });
  };

  const closeMobileMenu = () => setShowMobileMenu(false);

  const toggleMobileSection = (key: string) =>
    setExpandedMobileSection((prev) => (prev === key ? null : key));

  // ── Data (giữ nguyên từ source thực tế) ──
  const productSubmenu = useMemo(
    () => [
      {
        title: "Hàng hóa",
        items: [
          { label: "Danh sách hàng hóa", href: "/san-pham/danh-sach" },
          { label: "Thiết lập giá", href: "/san-pham/thiet-lap-gia" },
          { label: "Bảng giá sản phẩm mới", href: "/san-pham/bang-gia-san-pham-moi" },
          { label: "Thay đổi giá sản phẩm", href: "/san-pham/thay-doi-gia" },
        ],
      },
      {
        title: "Kiểm kho",
        items: [
          { label: "Kiểm kho", href: "/san-pham/kiem-kho" },
          { label: "Chuyển loại tồn", href: "/san-pham/chuyen-loai-ton" },
          {
            label: "Chất lượng hàng hóa",
            href: "/san-pham/chat-luong-hang-hoa",
          },
        ],
      },
      {
        title: "Kho hàng",
        items: [
          { label: "Chuyển hàng", href: "/san-pham/chuyen-hang" },
          {
            label: "Dự kiến chuyển kho",
            href: "/san-pham/du-kien-chuyen-kho",
          },
          { label: "Sản xuất", href: "/san-pham/san-xuat" },
          { label: "Công thức pha chế", href: "/san-pham/pha-che" },
          { label: "Xuất hủy", href: "/san-pham/xuat-huy" },
          {
            label: "Xuất dùng nội bộ",
            href: "/san-pham/xuat-dung-noi-bo",
          },
          {
            label: "Trả hàng xuất dùng nội bộ",
            href: "/san-pham/tra-hang-xuat-dung-noi-bo",
          },
        ],
      },
      {
        title: "Nhập hàng",
        items: [
          { label: "Nhà cung cấp", href: "/san-pham/nha-cung-cap" },
          { label: "Nhà máy", href: "/san-pham/nha-may" },
          { label: "Nhà sản xuất", href: "/san-pham/nha-san-xuat" },
          {
            label: "Biến động giá nhà máy",
            href: "/san-pham/nha-may/bien-dong-gia",
          },
          { label: "Đặt hàng nhập", href: "/san-pham/dat-hang-nhap" },
          {
            label: "Đặt hàng nhập chi tiết",
            href: "/san-pham/dat-hang-nhap-chi-tiet",
          },
          { label: "Nhập hàng", href: "/san-pham/nhap-hang" },
          { label: "Ghép xe", href: "/san-pham/ghep-xe" },
          { label: "Trả hàng nhập", href: "/san-pham/tra-hang-nhap" },
          {
            label: "Dự kiến đặt hàng",
            href: "/san-pham/du-kien-dat-hang",
          },
        ],
      },
    ],
    [],
  );

  const orderSubmenu = useMemo(
    () => [
      { label: "Đặt hàng", href: "/don-hang/dat-hang" },
      { label: "Hóa đơn", href: "/don-hang/hoa-don" },
      { label: "Hóa đơn VAT", href: "/don-hang/hoa-don-vat" },
      { label: "Ký gửi", href: "/don-hang/ky-gui" },
      { label: "Trả hàng", href: "/don-hang/tra-hang" },
      { label: "Cấn trừ công nợ", href: "/don-hang/can-tru-cong-no" },
      { label: "Báo đơn", href: "/don-hang/bao-don" },
      { label: "Tracking", href: "/don-hang/tracking" },
    ],
    [],
  );

  const financeSubmenu = useMemo(
    () => [
      { label: "Sổ quỹ", href: "/tai-chinh/so-quy" },
      { label: "Tài chính nội bộ", href: "/tai-chinh/tai-chinh-noi-bo" },
      { label: "Tiền mặt kho", href: "/tai-chinh/tien-mat-kho" },
      { label: "Phiếu chi kho", href: "/tai-chinh/phieu-chi-kho" },
      { label: "Quỹ nội bộ", href: "/tai-chinh/quy-noi-bo" },
      { label: "Approval tuần", href: "/tai-chinh/approval-tuan" },
      { label: "Đơn Lark Approval", href: "/tai-chinh/don-lark-approval" },
      { label: "Tạm ứng lương", href: "/tai-chinh/tam-ung-luong" },
      { label: "Xăng dầu & chăm sóc xe", href: "/tai-chinh/xe-co" },
      { label: "Tiền ứng xăng xe", href: "/tai-chinh/tien-ung-xang" },
      { label: "Biến động số dư", href: "/tai-chinh/bien-dong-so-du" },
      { label: "Sổ quỹ Misa", href: "/tai-chinh/so-quy-misa" },
    ],
    [],
  );

  const customerSubmenu = useMemo(
    () => [
      { label: "Danh sách khách hàng", href: "/khach-hang" },
      { label: "Lead", href: "/khach-hang/lead" },
      { label: "Khuyến mãi", href: "/khach-hang/khuyen-mai" },
      {
        label: "Demand khách hàng (OEM/đặt hộ)",
        href: "/khach-hang/demand-oem",
      },
      { label: "Hợp đồng", href: "/khach-hang/hop-dong" },
      { label: "Báo giá", href: "/khach-hang/bao-gia" },
      { label: "Theo dõi công nợ", href: "/khach-hang/theo-doi-cong-no" },
      { label: "Chành xe", href: "/khach-hang/chanh-xe" },
    ],
    [],
  );

  const filteredProductSubmenu = useFilteredSections(
    productSubmenu,
    ROUTE_PERMISSIONS,
  );
  const filteredOrderSubmenu = useFilteredMenuItems(
    orderSubmenu,
    ROUTE_PERMISSIONS,
  );
  const filteredFinanceSubmenu = useFilteredMenuItems(
    financeSubmenu,
    ROUTE_PERMISSIONS,
  );
  const filteredCustomerSubmenu = useFilteredMenuItems(
    customerSubmenu,
    ROUTE_PERMISSIONS,
  );

  useEffect(() => {
    if (showMobileMenu) {
      document.body.style.overflow = "hidden";
      document.body.style.touchAction = "none";
    } else {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
    }
    return () => {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
    };
  }, [showMobileMenu]);

  return (
    <header className="bg-brand-header text-brand-header-fg">
      <div className="flex items-center h-14">
        {/* ═══════════════════════════════════════════════
            DESKTOP LAYOUT — hidden dưới lg
        ════════════════════════════════════════════════ */}
        <div className="hidden lg:flex items-center flex-1 min-w-0 h-full">
          <div className="px-2 xl:px-4 flex items-center gap-4 xl:gap-8">
            <Link href="/" className="font-bold text-lg">
              Hisweetie
            </Link>

            <nav className="flex items-center gap-1">
              <Link
                href="/"
                className="whitespace-nowrap px-2 xl:px-4 py-2 hover:bg-brand-header-hover rounded transition-colors">
                Tổng quan
              </Link>

              {filteredProductSubmenu.length > 0 && (
                <div
                  className="relative"
                  onMouseEnter={() => setHoveredMenu("products")}
                  onMouseLeave={() => setHoveredMenu(null)}>
                  <button className="whitespace-nowrap px-2 xl:px-4 py-2 hover:bg-brand-header-hover rounded transition-colors">
                    Hàng hóa
                  </button>
                  {hoveredMenu === "products" && (
                    <div className="absolute top-full left-0 bg-white text-gray-800 shadow-2xl rounded-md min-w-max z-50 border">
                      <div className="flex gap-6 p-6">
                        {filteredProductSubmenu.map((section) => (
                          <div key={section.title}>
                            <div className="px-3 py-2 text-xs font-semibold text-gray-500 bg-gray-50">
                              {section.title}
                            </div>
                            <ul>
                              {section.items.map((item) => (
                                <li key={item.href}>
                                  <Link
                                    href={item.href}
                                    className="block px-4 py-2 hover:bg-gray-400 rounded-md text-md transition-colors">
                                    {item.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {filteredOrderSubmenu.length > 0 && (
                <div
                  className="relative"
                  onMouseEnter={() => setHoveredMenu("orders")}
                  onMouseLeave={() => setHoveredMenu(null)}>
                  <button className="whitespace-nowrap px-2 xl:px-4 py-2 hover:bg-brand-header-hover rounded transition-colors">
                    Đơn hàng
                  </button>
                  {hoveredMenu === "orders" && (
                    <div className="absolute top-full left-0 bg-white text-gray-800 shadow-2xl rounded-md z-50 border">
                      <ul>
                        {filteredOrderSubmenu.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              className="block px-5 py-2 min-w-max hover:bg-gray-400 rounded-md text-md transition-colors">
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {filteredCustomerSubmenu.length > 0 && (
                <div
                  className="relative"
                  onMouseEnter={() => setHoveredMenu("customers")}
                  onMouseLeave={() => setHoveredMenu(null)}>
                  <button className="whitespace-nowrap px-2 xl:px-4 py-2 hover:bg-brand-header-hover rounded transition-colors">
                    Khách hàng
                  </button>
                  {hoveredMenu === "customers" && (
                    <div className="absolute top-full left-0 bg-white text-gray-800 shadow-2xl rounded-md z-50 border">
                      <ul>
                        {filteredCustomerSubmenu.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              className="block px-5 py-2 min-w-max hover:bg-gray-400 rounded-md text-md transition-colors">
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {filteredFinanceSubmenu.length > 0 && (
                <div
                  className="relative"
                  onMouseEnter={() => setHoveredMenu("finance")}
                  onMouseLeave={() => setHoveredMenu(null)}>
                  <button className="whitespace-nowrap px-2 xl:px-4 py-2 hover:bg-brand-header-hover rounded transition-colors">
                    Tài chính
                  </button>
                  {hoveredMenu === "finance" && (
                    <div className="absolute top-full left-0 bg-white text-gray-800 shadow-2xl rounded-md z-50 border">
                      <ul>
                        {filteredFinanceSubmenu.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              className="block px-5 py-2 min-w-max hover:bg-gray-400 rounded-md text-md transition-colors">
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {anyReport && (
                <Link
                  href="/bao-cao"
                  className="whitespace-nowrap px-2 xl:px-4 py-2 hover:bg-brand-header-hover rounded transition-colors">
                  Báo cáo
                </Link>
              )}
            </nav>
          </div>

          {/* Màn hình hẹp hơn xl: thu khoảng cách; chỉ ô chi nhánh được co (tên dài thành "…") */}
          <div className="ml-auto min-w-0 px-2 xl:px-4 flex items-center gap-2 xl:gap-3 2xl:gap-4">
            <PaletteSwitcher />

            {posActions.length > 0 && (
              <div
                className="relative"
                onMouseEnter={() => setHoveredMenu("pos")}
                onMouseLeave={() => setHoveredMenu(null)}>
                <button className="whitespace-nowrap px-3 xl:px-4 py-2 bg-white text-brand-header-pill rounded-lg hover:bg-cyan-bg transition-colors font-semibold">
                  🛒 Bán hàng
                </button>
                {hoveredMenu === "pos" && (
                  <div className="absolute top-full left-0 bg-white text-gray-800 shadow-2xl rounded-md min-w-max z-50 border">
                    <ul className="px-2 py-2">
                      {posActions.map((item) => (
                        <li key={item.key}>
                          <Link
                            href={item.href}
                            className="block px-4 py-2 hover:bg-gray-400 rounded-md text-md transition-colors">
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <AiAssistantButton variant="desktop" />

            <BranchSelector />

            <SepayNotificationBell />

            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 px-3 py-2 hover:bg-brand-header-hover rounded transition-colors">
                <div className="w-8 h-8 bg-brand rounded-full flex items-center justify-center ring-2 ring-white/70">
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-sm font-medium text-white">
                      {user?.name?.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                {/* <span className="text-sm">{user?.name}</span> */}
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-white text-gray-800 rounded-lg shadow-lg py-2 z-50">
                  <div className="px-4 py-2 border-b">
                    <p className="text-sm font-medium text-gray-900">
                      {user?.name}
                    </p>
                    <p className="text-xs text-gray-500">{user?.email}</p>
                  </div>
                  <div className="flex flex-col">
                    <Link
                      href="/cai-dat"
                      className="px-4 py-2 text-sm hover:bg-gray-100">
                      Cài Đặt
                    </Link>
                    <Link
                      href="/cai-dat/thiet-bi"
                      className="px-4 py-2 text-sm hover:bg-gray-100">
                      Thiết bị đăng nhập
                    </Link>
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        setShowPrinter(true);
                      }}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100">
                      Máy in Bluetooth
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100">
                      Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════
            MOBILE LAYOUT — hiện dưới lg
        ════════════════════════════════════════════════ */}
        <div className="flex lg:hidden items-center justify-between w-full px-4">
          <Link href="/" className="font-bold text-lg">
            Hisweetie
          </Link>
          <div className="flex items-center gap-1">
            <SepayNotificationBell />
            <ChatSidebarToggle />
            <AiAssistantButton variant="mobile" />
            <PaletteSwitcher />
            {posActions.length > 0 && (
              <Link
                href={posActions[0]?.href ?? "/ban-hang"}
                className="p-2 hover:bg-brand-header-hover rounded transition-colors"
                aria-label="Bán hàng">
                <ShoppingCart className="w-5 h-5" />
              </Link>
            )}
            <button
              onClick={() => setShowMobileMenu(true)}
              className="p-2 hover:bg-brand-header-hover rounded transition-colors"
              aria-label="Mở menu">
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════
          MOBILE DRAWER
      ════════════════════════════════════════════════ */}
      {showMobileMenu && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={closeMobileMenu}
          />

          {/* Drawer — blue theme */}
          <div className="fixed top-0 left-0 h-full w-72 bg-brand-dark z-50 flex flex-col lg:hidden shadow-xl">
            {/* Drawer header */}
            <div className="flex items-center justify-between px-4 h-14 border-b border-brand-dark flex-shrink-0">
              <Link
                href="/"
                onClick={closeMobileMenu}
                className="font-bold text-lg text-white">
                Hisweetie
              </Link>
              <button
                onClick={closeMobileMenu}
                className="p-2 hover:bg-brand-dark rounded transition-colors">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            {/* Drawer nav */}
            <nav className="flex-1 overflow-y-auto py-2">
              <Link
                href="/"
                onClick={closeMobileMenu}
                className="flex items-center px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark transition-colors">
                Tổng quan
              </Link>

              {/* Hàng hóa accordion */}
              {filteredProductSubmenu.length > 0 && (
                <div>
                  <button
                    onClick={() => toggleMobileSection("products")}
                    className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark transition-colors">
                    <span>Hàng hóa</span>
                    <ChevronDown
                      className={`w-4 h-4 text-white transition-transform duration-200 ${expandedMobileSection === "products" ? "rotate-180" : ""}`}
                    />
                  </button>
                  {expandedMobileSection === "products" && (
                    <div className="bg-brand-overlay">
                      {filteredProductSubmenu.map((section) => (
                        <div key={section.title}>
                          <p className="px-6 pt-3 pb-1 text-xs font-semibold text-cyan-soft uppercase tracking-wider">
                            {section.title}
                          </p>
                          {section.items.map((item) => (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={closeMobileMenu}
                              className="flex items-center px-8 py-2.5 text-sm text-white hover:bg-brand-dark transition-colors">
                              {item.label}
                            </Link>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Đơn hàng accordion */}
              {filteredOrderSubmenu.length > 0 && (
                <div>
                  <button
                    onClick={() => toggleMobileSection("orders")}
                    className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark transition-colors">
                    <span>Đơn hàng</span>
                    <ChevronDown
                      className={`w-4 h-4 text-white transition-transform duration-200 ${expandedMobileSection === "orders" ? "rotate-180" : ""}`}
                    />
                  </button>
                  {expandedMobileSection === "orders" && (
                    <div className="bg-brand-overlay">
                      {filteredOrderSubmenu.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={closeMobileMenu}
                          className="flex items-center px-8 py-2.5 text-sm text-white hover:bg-brand-dark transition-colors">
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Khách hàng accordion */}
              {filteredCustomerSubmenu.length > 0 && (
                <div>
                  <button
                    onClick={() => toggleMobileSection("customers")}
                    className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark transition-colors">
                    <span>Khách hàng</span>
                    <ChevronDown
                      className={`w-4 h-4 text-white transition-transform duration-200 ${expandedMobileSection === "customers" ? "rotate-180" : ""}`}
                    />
                  </button>
                  {expandedMobileSection === "customers" && (
                    <div className="bg-brand-overlay">
                      {filteredCustomerSubmenu.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={closeMobileMenu}
                          className="flex items-center px-8 py-2.5 text-sm text-white hover:bg-brand-dark transition-colors">
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tài chính accordion */}
              {filteredFinanceSubmenu.length > 0 && (
                <div>
                  <button
                    onClick={() => toggleMobileSection("finance")}
                    className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark transition-colors">
                    <span>Tài chính</span>
                    <ChevronDown
                      className={`w-4 h-4 text-white transition-transform duration-200 ${expandedMobileSection === "finance" ? "rotate-180" : ""}`}
                    />
                  </button>
                  {expandedMobileSection === "finance" && (
                    <div className="bg-brand-overlay">
                      {filteredFinanceSubmenu.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={closeMobileMenu}
                          className="flex items-center px-8 py-2.5 text-sm text-white hover:bg-brand-dark transition-colors">
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Báo cáo */}
              {anyReport && (
                <Link
                  href="/bao-cao"
                  onClick={closeMobileMenu}
                  className="flex items-center px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark transition-colors">
                  Báo cáo
                </Link>
              )}

              {/* Bán hàng shortcut + Đặt xe giao hàng */}
              <div className="px-4 mt-3">
                <div className="border border-brand-dark rounded-lg overflow-hidden">
                  {posActions.map((item) => (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark transition-colors border-b border-brand-dark last:border-b-0">
                      <ShoppingCart className="w-4 h-4" />
                      {item.label}
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileMenu();
                      setShowDeliveryQuick(true);
                    }}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark transition-colors">
                    <Truck className="w-4 h-4" />
                    Đặt xe giao hàng
                  </button>
                </div>
              </div>
            </nav>

            {/* Drawer footer — User info + Cài đặt + Logout */}
            <div className="flex-shrink-0 border-t border-brand-dark">
              <div className="px-4 py-3 border-b border-brand-dark">
                <BranchSelector dropUp />
              </div>

              {/* User info + buttons — giữ nguyên */}
              <div className="px-4 py-3">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 bg-brand rounded-full flex items-center justify-center flex-shrink-0">
                    {user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-medium text-white">
                        {user?.name?.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {user?.name}
                    </p>
                    <p className="text-xs text-cyan-soft truncate">
                      {user?.email}
                    </p>
                  </div>
                </div>

                <Link
                  href="/cai-dat/thiet-bi"
                  onClick={closeMobileMenu}
                  className="mb-2 flex items-center justify-center gap-1.5 px-3 py-2 text-sm text-white border border-brand-dark rounded-lg hover:bg-brand-dark transition-colors">
                  <MonitorSmartphone className="w-4 h-4" />
                  Thiết bị đăng nhập
                </Link>
                <div className="flex gap-2">
                  <Link
                    href="/cai-dat"
                    onClick={closeMobileMenu}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm text-white border border-brand-dark rounded-lg hover:bg-brand-dark transition-colors">
                    <Settings className="w-4 h-4" />
                    Cài đặt
                  </Link>
                  <button
                    onClick={() => {
                      closeMobileMenu();
                      handleLogout();
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm text-red-300 border border-red-400/50 rounded-lg hover:bg-brand-dark transition-colors">
                    <LogOut className="w-4 h-4" />
                    Đăng xuất
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
      {showDeliveryQuick && (
        <DeliveryBookingQuick onClose={() => setShowDeliveryQuick(false)} />
      )}
      {showPrinter && (
        <ThermalPrinterModal onClose={() => setShowPrinter(false)} />
      )}
    </header>
  );
}
