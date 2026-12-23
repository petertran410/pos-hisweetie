import type { LeadLinkMethod, LeadSource, LeadStatus } from "./lead";

export type ZaloContactKind = "user" | "group";

export interface ZaloContact {
  id: number;
  customerId: number;
  kind: ZaloContactKind;
  // Zalo cá nhân: số Zalo; kênh khác (Zalo OA, Facebook, Shopee…): tid hội thoại (fb…, zl…, sp…)
  zaloId: string;
  name: string | null;
  // Kênh của hội thoại kênh khác. Zalo cá nhân / nhóm Zalo: tài khoản Zalo thấy số này — cùng 1
  // người / 1 nhóm, mỗi tài khoản Zalo 1 số khác, nên số chỉ dùng được trên kênh đó (null = ID cũ chưa rõ kênh)
  pagePid?: string | null;
}

export interface ChatChannel {
  pagePid: string;
  name: string;
  // Ảnh đại diện tài khoản Zalo của kênh
  avatar: string | null;
  platform: "zalo" | "zaloweb" | string;
  connectionError: { at: string | null; note: string | null } | null;
  // Đã liên kết nhưng kênh không còn trên Smax
  missing: boolean;
}

// Khách POS gắn với 1 hội thoại Zalo (1 nhóm có thể gắn nhiều khách)
export interface LinkedCustomer {
  id: number;
  code: string | null;
  name: string;
  contactId: number;
}

export interface ChatContext {
  customer: { id: number; code: string | null; name: string; phone: string | null };
  salePic: { id: number; name: string } | null;
  // Lead nguồn của khách (null: không có / không có quyền leads:view)
  lead: {
    id: number;
    code: string;
    source: LeadSource;
    channelName: string | null;
    status: LeadStatus;
    linkMethod: LeadLinkMethod | null;
    createdAt: string;
    cskhName: string | null;
  } | null;
  myChannels: ChatChannel[];
  // sharedWith: khách khác cùng gắn nhóm này
  contacts: {
    // Cũ: 1 ID cá nhân (backend cũ). Mới: `users` — mỗi kênh Zalo cá nhân 1 số, chọn bằng userOnChannel
    user: (ZaloContact & { sharedWith?: LinkedCustomer[] }) | null;
    // sharedWith: khách khác cùng gắn số Zalo này (1 hội thoại cá nhân gắn được nhiều khách)
    users?: (ZaloContact & { pageName?: string | null; sharedWith?: LinkedCustomer[] })[];
    // pageName: tên tài khoản Zalo (kênh) thấy ID nhóm
    groups: (ZaloContact & { sharedWith: LinkedCustomer[]; pageName?: string | null })[];
    // Hội thoại trên kênh khác Zalo cá nhân, mỗi cái gắn 1 kênh (pagePid)
    others: (ZaloContact & { sharedWith: LinkedCustomer[] })[];
  };
  // null = không có quyền xem công nợ
  debt: number | null;
  recentOrders: { id: number; code: string; date: string; total: number; status: string | null }[];
  recentInvoices: {
    id: number;
    code: string;
    date: string;
    total: number;
    debt: number;
    status: string | null;
  }[];
  // Báo đơn Giao hàng gần đây; null = không có quyền xem
  recentPackingSlips: {
    id: number;
    code: string;
    date: string;
    packages: number;
    paymentMethod: string;
    cashAmount: number | null;
    documents: string[];
    // Hóa đơn trong báo đơn có hàng lạnh (sản phẩm cargoType COLD)
    hasColdItems: boolean;
  }[] | null;
  confirmBeforeSend: boolean;
}

export interface ChatMessage {
  id: string;
  text: string;
  type: "message" | "system";
  fromMe: boolean;
  senderPid: string | null;
  senderName: string | null;
  attachments: { url: string; thumbnail: string | null; title: string; type: string }[];
  // Ảnh/video gửi cùng lượt có chung mã (Zalo group_layout_id)
  albumId: string | null;
  // Tin sticker Zalo (ảnh lấy theo mã, xem lib/chat/stickers.ts)
  stickerId: string | null;
  // Tin sticker Facebook: URL ảnh sticker
  stickerImage?: string | null;
  // Tin trả lời: trích tin gốc
  quote?: { pid: string | null; text: string; senderName: string | null } | null;
  // Cảm xúc gộp theo icon (HEART, LIKE, HAHA, WOW, CRY, ANGRY…); mine = kênh của mình đã thả
  reactions?: { icon: string; count: number; mine: boolean; users: { name: string | null; avatar: string | null }[] }[];
  // Đã thu hồi (kênh hoặc khách) — vẫn có nội dung gốc
  recalled?: boolean;
  createdAt: string;
}

export interface ChatMessagesPage {
  thread: { name: string; chatType: string } | null;
  // pid người gửi (khác kênh) → tên + avatar
  senders?: Record<string, { name: string | null; avatar: string | null }>;
  messages: ChatMessage[];
  hasMore: boolean;
  // Thả cảm xúc được không (backend đã cấu hình token Smax)
  canReact?: boolean;
}

export interface SharedGroup {
  zaloId: string;
  name: string;
  memberCount: number;
  lastMessageAt: string | null;
  avatar: string | null;
  memberPreview: { name: string | null; avatar: string | null }[];
  saved: boolean;
}

export interface SharedGroupsResult {
  groups: SharedGroup[];
  scannedAt: string;
  // Smax chỉ trả tối đa 500 nhóm hoạt động gần nhất của kênh
  truncated: boolean;
}

/** Tin nhắn nhanh sidechat (gõ #mã để chèn): ownerId null = chung, còn lại = riêng của mình. */
export interface QuickReply {
  id: number;
  ownerId: number | null;
  shortcut: string;
  content: string;
  // Ảnh/video/tệp gửi kèm (đã lưu trên POS như tệp đính kèm)
  media: OutgoingAttachment[];
  updatedAt: string;
}
export interface QuickReplyList {
  shared: QuickReply[];
  mine: QuickReply[];
  canManageShared: boolean;
}

/** Album / tệp trong Thư viện Smax (https://smax.ai/bizs/<biz>/storages). */
export interface LibraryAlbum {
  id: string;
  name: string;
  count: number | null;
  picture: string | null;
}
export interface LibraryFile {
  id: string;
  name: string;
  mime: string;
  size: number | null;
  url: string;
  createdAt: string;
}

/** Tệp đã tải lên POS, chờ gửi qua Zalo (path do backend cấp). */
/** PDF công bố của sản phẩm, chọn để gửi kèm tin. */
export interface PublicationFile {
  id: number;
  name: string;
  size: number | null;
  url: string;
  productId: number;
  productCode: string;
  productName: string;
  productImage: string | null;
  publicationDate: string | null;
}

export interface OutgoingAttachment {
  path: string;
  kind: "image" | "video" | "file";
  name: string;
  size: number;
  // URL xem trước trên POS
  url: string;
}

export interface ChatDraft {
  text: string;
  attachments: OutgoingAttachment[];
  // Ảnh VietQR thanh toán (tin công nợ gửi nhanh)
  qrImageUrl?: string;
  // Ảnh sản phẩm / Báo đơn tick chọn gửi kèm (gửi id, backend tra URL); productId = id báo đơn khi kind="packingSlip"
  productImages?: {
    id: number;
    url: string;
    productId: number;
    productName: string;
    kind?: "packingSlip";
  }[];
  // Sticker Zalo — gửi thành 1 tin riêng
  stickerId?: string;
  // Đang trả lời tin (pid + trích đoạn để hiển thị)
  replyTo?: { pid: string; preview: string; senderName: string | null; thumb?: string | null };
  // Tag thành viên nhóm Zalo: "@Tên" tại pos trong text (len gồm "@")
  mentions?: ChatMention[];
  // Tin nhắc khách đặt lại (AI soạn) → backend ghi nhận đã nhắc khi gửi thành công
  purpose?: "reorder";
}

export interface ChatMention {
  uid: string;
  pos: number;
  len: number;
}

/** Thành viên nhóm Zalo gợi ý khi gõ "@" (uid = ID Zalo, không có tiền tố zlw). */
export interface MentionMember {
  uid: string;
  name: string;
  avatar: string | null;
}

export interface RecentChat {
  tid: string;
  zaloId: string;
  pagePid: string;
  // zaloweb, zalo (OA), facebook, instagram, tiktokweb, shopee, custom…
  platform: string;
  // Bình luận bài viết (Facebook…), khác tin nhắn Messenger
  isComment?: boolean;
  // SĐT khách Smax thu được (Facebook…) — điền sẵn khi tạo lead
  phones?: string[];
  // Đã gắn lead (trang Lead) → hiện "Lead · tên", tránh tạo trùng
  lead?: { id: number; name: string; status: string } | null;
  // Messenger: META_AI = Meta Business AI đang trả lời; bật được khi canPassControlAI
  controlledBy?: string | null;
  canPassControlAI?: boolean;
  // Smax báo trả lời được qua API (Facebook ngoài 24h, Shopee… thường không)
  canReply: boolean;
  channelName: string;
  name: string;
  isGroup: boolean;
  lastMessage: string;
  lastMessageAt: string | null;
  unread: boolean;
  // Khách chờ quá 30 phút giờ làm (T2–T6 8–18h, T7 8–12h) chưa được trả lời; null = không cần báo
  waiting?: { minutes: number; since: string; upset: boolean } | null;
  // Nhãn phân loại (AI khi bấm "Phân loại" hoặc gắn tay); stale = có tin mới sau lúc gắn
  aiLabel?: {
    label: "order" | "price" | "complaint" | "delivery" | "other";
    reason: string | null;
    pending: boolean;
    manual: boolean;
    stale: boolean;
    /** Nhãn tự động từ phân loại từng tin (Message Intelligence), không phải nút "Phân loại" */
    auto?: boolean;
  } | null;
  /** Hội thoại trong danh sách loại trừ: tin không gửi AI phân loại */
  intelExcluded?: boolean;
  // Tổng số tin của thread — "tin mới" = chênh lệch so với lần xem gần nhất trên POS
  messageCount: number;
  avatar: string | null;
  memberPreview: { name: string | null; avatar: string | null }[];
  smaxUrl: string;
  // linked: đã lưu ID Zalo cho khách; byCode: đoán theo mã khách trong tên nhóm
  match:
    | {
        type: "linked";
        customer: { id: number; code: string | null; name: string };
        contactId: number;
        kind: ZaloContactKind;
        // Mọi khách gắn hội thoại này (khách đầu = customer)
        customers: LinkedCustomer[];
      }
    | { type: "byCode"; customer: { id: number; code: string | null; name: string } }
    // Gợi ý theo SĐT khách Smax thu được (Facebook…)
    | { type: "byPhone"; customer: { id: number; code: string | null; name: string } }
    | null;
}

export interface ZaloProfile {
  kind: ZaloContactKind;
  zaloId: string;
  name: string | null;
  avatar: string | null;
  memberCount: number | null;
  // Nhóm: tối đa 4 thành viên để ghép avatar kiểu Zalo
  memberPreview: { name: string | null; avatar: string | null }[];
  // Chỉ chat trực tiếp; null nếu không tra được
  friend: { isFriend: boolean; isRequested: boolean; isRequesting: boolean } | null;
  platform?: string;
  // false = Smax báo không trả lời được qua API (Facebook ngoài 24h, Shopee…)
  canReply?: boolean;
  // Bình luận bài viết Facebook: link bài viết (kèm comment_id)
  isComment?: boolean;
  commentUrl?: string | null;
  // Messenger: META_AI = Meta Business AI đang trả lời; bật được khi canPassControlAI
  controlledBy?: string | null;
  canPassControlAI?: boolean;
  // Zalo cá nhân: tên hội thoại trên Smax (đổi được từ POS) và tên gợi nhớ Sale đặt trên app Zalo
  // (Smax đồng bộ; nếu có thì được ưu tiên hiện như trên Smax)
  smaxName?: string | null;
  alias?: string | null;
  canRename?: boolean;
  smaxUrl: string;
  // Môi trường thử nghiệm: hỏi xác nhận trước khi gửi
  confirmBeforeSend?: boolean;
}

/** Nội dung gửi của 1 lượt (dùng chung chat theo khách và hội thoại chưa gắn khách). */
export interface SendBody {
  text?: string;
  attachments?: Pick<OutgoingAttachment, "path" | "kind" | "name">[];
  qrImageUrl?: string;
  productImageIds?: number[];
  packingSlipImageIds?: number[];
  // Gửi ảnh trước chữ (Báo đơn 1 ảnh)
  imagesFirst?: boolean;
  stickerId?: string;
  replyToPid?: string;
  mentions?: ChatMention[];
  // Chuyển tiếp ảnh/tệp đã có trên máy chủ Zalo
  forwardMedia?: { url: string; kind: "image" | "file" }[];
  // Messenger: gửi kèm thẻ HUMAN_AGENT → lấy lại quyền trả lời từ Meta Business AI
  humanAgent?: boolean;
  confirmed?: boolean;
  // Chỉ gửi theo khách POS (backend từ chối trường lạ ở hội thoại chưa gắn khách)
  purpose?: "reorder";
}

/** Hội thoại Zalo chưa gắn khách POS, mở từ "Đang chat gần đây". */
export interface LooseThread {
  pagePid: string;
  tid: string;
  zaloId: string;
  isGroup: boolean;
  name: string;
  // Nền tảng của kênh (thiếu = Zalo cá nhân, dữ liệu lưu từ trước)
  platform?: string;
  phones?: string[];
  lead?: { id: number; name: string; status: string } | null;
  // Khách đoán theo mã trong tên nhóm / SĐT — gợi ý gắn nhanh
  suggestion?: { id: number; code: string | null; name: string } | null;
}
