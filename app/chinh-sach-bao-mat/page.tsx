import type { Metadata } from "next";

// Trang công khai (không cần đăng nhập): link này khai trên App Store / Google Play
// và mở từ app mobile. Khi hệ thống thu thập thêm loại dữ liệu hoặc gửi dữ liệu cho
// bên thứ ba mới, phải sửa trang này và ngày cập nhật.

export const metadata: Metadata = {
  title: "Chính sách quyền riêng tư",
  description: "Chính sách quyền riêng tư của hệ thống và ứng dụng HiSweetie POS",
};

const UPDATED_AT = "11/12/2026";
const COMPANY = "CÔNG TY TNHH XNK HI SWEETIE VIỆT NAM";
const EMAIL = "cskh@hisweetievietnam.com.vn";
const PHONE = "+84 973 123 230";

type Section = { title: string; intro?: string; items: string[] };

const SECTIONS: Section[] = [
  {
    title: "1. Phạm vi",
    items: [
      "Chính sách này áp dụng cho ứng dụng HiSweetie POS (iPhone và Android) và trang web quản lý bán hàng cùng tên.",
      "HiSweetie POS là công cụ làm việc nội bộ. Tài khoản chỉ dành cho nhân viên và người được công ty cấp quyền, không mở đăng ký cho công chúng.",
      "Hệ thống cũng lưu thông tin của khách hàng, đối tác của công ty để phục vụ việc mua bán.",
    ],
  },
  {
    title: "2. Dữ liệu được xử lý",
    items: [
      "Tài khoản nhân viên: họ tên, email, số điện thoại, ảnh đại diện (lấy từ tài khoản Lark của công ty hoặc do quản trị viên nhập), vai trò, chi nhánh và quyền. Mật khẩu chỉ lưu ở dạng đã băm.",
      "Thiết bị và nhật ký: mã nhận diện thiết bị do ứng dụng tự tạo, loại thiết bị và hệ điều hành, địa chỉ IP, thời điểm đăng nhập, mã nhận thông báo đẩy và lịch sử thao tác trên hệ thống.",
      "Dữ liệu nhân viên nhập khi làm việc: tên, số điện thoại, email, địa chỉ, mã số thuế, công nợ, đơn hàng và hóa đơn của khách hàng, đối tác; ảnh và tệp đính kèm chứng từ.",
      "Tin nhắn trao đổi với khách hàng qua các kênh chat của công ty (ví dụ Zalo).",
      "Vị trí của xe công ty từ thiết bị giám sát hành trình gắn trên xe.",
    ],
  },
  {
    title: "3. Quyền trên điện thoại",
    items: [
      "Camera: quét mã vạch, mã QR và chụp ảnh đính kèm chứng từ, chỉ khi bạn mở chức năng đó.",
      "Ảnh: lấy ảnh bạn chọn để đính kèm vào chứng từ và hàng hóa.",
      "Thông báo: báo cho bạn khi có việc cần biết, ví dụ đơn đã giao.",
      "Ứng dụng không lấy vị trí, danh bạ hay ghi âm từ điện thoại của bạn.",
    ],
  },
  {
    title: "4. Mục đích sử dụng",
    items: [
      "Đăng nhập, phân quyền và bảo vệ tài khoản.",
      "Lập đơn, hóa đơn, quản lý kho, giao hàng, công nợ, kế toán và chăm sóc khách hàng.",
      "Gửi thông báo công việc, xử lý sự cố và cập nhật ứng dụng.",
      "Đo lường và tối ưu quảng cáo của công ty (xem mục 5).",
    ],
  },
  {
    title: "5. Chia sẻ với bên thứ ba",
    intro: "Công ty không bán dữ liệu cá nhân. Dữ liệu chỉ được gửi cho các bên dưới đây, trong phạm vi cần cho công việc:",
    items: [
      "Lark: đăng nhập bằng tài khoản công ty và thông báo nội bộ.",
      "Expo, Apple và Google: gửi thông báo đẩy và phân phối bản cập nhật ứng dụng.",
      "MISA: hạch toán và hóa đơn điện tử.",
      "VietQR: tra cứu mã số thuế và tạo mã thanh toán chuyển khoản.",
      "Ngân hàng và SePay: đối soát giao dịch chuyển khoản.",
      "Smax, Zalo: nhắn tin với khách hàng và gửi thông báo giao hàng.",
      "TrackAsia: tra cứu địa chỉ và tuyến đường giao hàng.",
      "Meta và TikTok, để đo lường và tối ưu quảng cáo của công ty: khi lập hóa đơn, gửi số điện thoại và email của khách ở dạng đã băm (không gửi dạng gốc), mã khách hàng đã băm, mã đơn, giá trị đơn, mã và số lượng sản phẩm. Khi thêm khách hàng mới, gửi số điện thoại đã băm cho TikTok.",
      "Nhà cung cấp dịch vụ trí tuệ nhân tạo: phân loại tin nhắn khách hàng (đã che bớt thông tin nhạy cảm) và trả lời câu hỏi của nhân viên từ dữ liệu trong hệ thống.",
      "Đơn vị vận chuyển khi cần giao hàng, và cơ quan nhà nước khi pháp luật yêu cầu.",
      "Một số bên đặt máy chủ ngoài Việt Nam, nên dữ liệu nêu trên có thể được chuyển ra nước ngoài.",
    ],
  },
  {
    title: "6. Lưu trữ và bảo mật",
    items: [
      "Dữ liệu được lưu trên máy chủ do công ty quản lý; ứng dụng kết nối qua HTTPS.",
      "Mỗi người chỉ xem được phần dữ liệu theo quyền được cấp, và thao tác được ghi nhật ký.",
      "Trên điện thoại, mã đăng nhập được lưu trong kho bảo mật của hệ điều hành. Khi đăng xuất, mã đăng nhập và đơn đang soạn dở trên máy được xóa.",
    ],
  },
  {
    title: "7. Thời gian lưu giữ",
    items: [
      "Dữ liệu được giữ trong thời gian cần cho công việc đã nêu. Chứng từ mua bán, hóa đơn và sổ sách được giữ theo thời hạn mà pháp luật kế toán, thuế yêu cầu.",
      "Khi nhân viên nghỉ việc, tài khoản bị khóa. Lịch sử thao tác và chứng từ đã lập vẫn được giữ để đối chiếu.",
    ],
  },
  {
    title: "8. Quyền của bạn",
    items: [
      "Bạn có quyền yêu cầu được biết, xem, sửa, xóa dữ liệu của mình, rút lại sự đồng ý, hoặc phản đối việc xử lý (kể cả việc dùng cho quảng cáo), theo pháp luật Việt Nam về bảo vệ dữ liệu cá nhân.",
      `Để yêu cầu, gửi email tới ${EMAIL} hoặc gọi ${PHONE}. Công ty xác minh người yêu cầu rồi xử lý trong thời hạn pháp luật quy định. Dữ liệu mà pháp luật buộc lưu thì chưa thể xóa.`,
    ],
  },
  {
    title: "9. Thay đổi chính sách",
    items: ["Khi chính sách thay đổi, công ty cập nhật trang này và ghi ngày cập nhật ở đầu trang."],
  },
];

const ENGLISH: string[] = [
  `HiSweetie POS is an internal sales management app operated by ${COMPANY}. Accounts are issued by the company to its staff; there is no public sign-up.`,
  "We process staff account details (name, email, phone, avatar), a device identifier, device type, IP address, push token and activity logs, and the business records staff enter (customer and partner contact details, orders, invoices, debts, photos).",
  "The camera and photo library are used only to scan codes and attach pictures you choose. The app does not collect your location, contacts or audio.",
  "We do not sell personal data. It is shared with service providers for sign-in, notifications, accounting, e-invoicing, payments, messaging, delivery and AI processing. To measure and optimise our advertising, we send Meta and TikTok hashed customer phone numbers and emails, a hashed customer ID, and order details (order code, value, product codes and quantities) when an invoice is created, and a hashed phone number to TikTok when a new customer is added.",
  `To access, correct or delete your data, or to object to its processing, email ${EMAIL}. Records that the law requires us to keep cannot be deleted before that period ends.`,
];

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 text-gray-700">
      <h1 className="text-2xl font-bold text-gray-900">Chính sách quyền riêng tư</h1>
      <p className="mt-2 text-sm text-gray-500">
        HiSweetie POS · {COMPANY} · Cập nhật {UPDATED_AT}
      </p>

      {SECTIONS.map((section) => (
        <section key={section.title} className="mt-8">
          <h2 className="text-lg font-semibold text-gray-900">{section.title}</h2>
          {section.intro && <p className="mt-2 leading-relaxed">{section.intro}</p>}
          <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}

      <section lang="en" className="mt-10 border-t pt-8">
        <h2 className="text-lg font-semibold text-gray-900">Privacy Policy (English summary)</h2>
        {ENGLISH.map((paragraph) => (
          <p key={paragraph} className="mt-3 leading-relaxed">
            {paragraph}
          </p>
        ))}
      </section>

      <footer className="mt-10 border-t pt-6 text-sm text-gray-500">
        {COMPANY} ·{" "}
        <a href={`mailto:${EMAIL}`} className="text-brand hover:underline">
          {EMAIL}
        </a>{" "}
        · {PHONE}
      </footer>
    </main>
  );
}
