"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Phone, Search } from "lucide-react";

/** Đầu trang cho khách. Ô tìm chỉ hiện ở trang chi tiết: trang danh sách đã có ô tìm lớn. */
export function PublicHeader() {
  const onList = usePathname() === "/cong-thuc";
  return (
    <header className="public-header">
      <div className="public-wrap public-nav">
        <Link href="/cong-thuc" className="public-brand" aria-label="LerMao và Trà Phượng Hoàng, trang công thức pha chế">
          <Image src="/brands/lermao.webp" alt="LerMao" width={72} height={72} priority />
          <Image src="/brands/tra-phuong-hoang.webp" alt="Trà Phượng Hoàng" width={172} height={72} priority />
        </Link>
        {!onList && (
          <form action="/cong-thuc" role="search" className="public-search">
            <Search aria-hidden="true" />
            <input name="search" type="search" aria-label="Tìm công thức" placeholder="Tìm công thức" />
          </form>
        )}
        <nav className="public-links" aria-label="Trang công thức">
          <Link href="/cong-thuc">Công thức</Link>
          <a href="tel:+84973123230" aria-label="Gọi 0973 123 230">
            <Phone aria-hidden="true" />
            <span>0973 123 230</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
