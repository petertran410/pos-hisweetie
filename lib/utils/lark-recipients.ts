/** Phần dữ liệu của sự kiện "Gửi thông báo" cần để giải thích vì sao không có tin riêng. */
export interface NotifyEventRecipients {
  /** Tên người phụ trách không được nhắn riêng vì chính họ vừa thao tác. */
  skippedActor?: string[];
  /** Kết quả gửi vào nhóm Lark (tag đủ người phụ trách, kể cả người vừa thao tác). */
  group?: { mentioned?: string[] };
}

/**
 * Câu giải thích khi sự kiện "Gửi thông báo" không có tin riêng nào
 * (Thay đổi giá, Bảng giá sản phẩm mới).
 */
export function noDirectMessageText(d: NotifyEventRecipients): string {
  // Sự kiện không lưu skippedActor: nhóm Lark đã tag người phụ trách mà không ai nhận
  // tin riêng → người được tag chính là người vừa thao tác.
  const skipped = d.skippedActor ?? d.group?.mentioned;
  if (skipped?.length)
    return `Không nhắn riêng ${skipped.join(", ")} (chính là người vừa thao tác)`;
  return skipped
    ? "Không có người nhận (kiểm tra Cấu hình duyệt)"
    : "Không có người nhận tin riêng";
}
