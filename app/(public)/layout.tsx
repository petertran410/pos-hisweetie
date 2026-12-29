import { Mail, Phone } from "lucide-react";
import { PublicHeader } from "@/components/public-recipes/PublicHeader";
import "@/components/public-price/be-vietnam-pro.css";
import "./public.css";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-shell">
      <PublicHeader />
      {children}
      <footer className="public-footer">
        <div className="public-wrap">
          <div>
            <strong>Công ty TNHH XNK Hi Sweetie Việt Nam</strong>
            <p>Nhà nhập khẩu nguyên liệu pha chế LerMao và Trà Phượng Hoàng, từ năm 2018.</p>
          </div>
          <ul>
            <li>
              <a href="tel:+84973123230">
                <Phone aria-hidden="true" />
                0973 123 230
              </a>
            </li>
            <li>
              <a href="mailto:cskh@hisweetievietnam.com.vn">
                <Mail aria-hidden="true" />
                cskh@hisweetievietnam.com.vn
              </a>
            </li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
