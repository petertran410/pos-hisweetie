import { useMyChannels } from "@/lib/hooks/useSmaxChat";
import { useChatSidebarStore } from "@/lib/store/chatSidebar";
import type { ChatChannel } from "@/lib/types/smaxChat";

/** Kênh đang dùng: kênh đã chọn (nếu còn), ưu tiên Zalo cá nhân còn trên Smax. */
export function pickChannel(channels: ChatChannel[], pagePid: string | null): ChatChannel | undefined {
  const usable = channels.filter((c) => !c.missing && c.platform === "zaloweb");
  return (
    channels.find((c) => c.pagePid === pagePid && !c.missing) ??
    usable[0] ??
    channels.find((c) => !c.missing) ??
    channels[0]
  );
}

/** Kênh của tôi (mọi nền tảng) + kênh đang chọn (dùng chung đầu sidebar, thanh thu gọn, gần đây). */
export function useActiveChannel(enabled = true) {
  const { data: channels, isLoading } = useMyChannels(enabled);
  const pagePid = useChatSidebarStore((s) => s.pagePid);
  const channel = channels ? pickChannel(channels, pagePid) : undefined;
  const usable = (channels ?? []).filter((c) => !c.missing);
  return { channels: channels ?? [], usable, channel, isLoading };
}

/**
 * Số Zalo cá nhân của khách dùng được trên kênh: số của đúng tài khoản Zalo đó, không có thì số cũ chưa rõ
 * tài khoản. Số của tài khoản khác gửi qua kênh này sẽ tới sai người → không trả.
 */
export function userOnChannel<T extends { pagePid?: string | null }>(
  contacts: { user: T | null; users?: T[] },
  pagePid: string | undefined,
): T | null {
  const users = contacts.users ?? (contacts.user ? [contacts.user] : []);
  return users.find((u) => !!pagePid && u.pagePid === pagePid) ?? users.find((u) => !u.pagePid) ?? null;
}

/** Nhóm Zalo dùng được trên kênh: ID nhóm của đúng tài khoản Zalo đó (hoặc chưa rõ tài khoản). */
export function groupsOnChannel<T extends { pagePid?: string | null }>(groups: T[], pagePid: string | undefined): T[] {
  return groups.filter((g) => !g.pagePid || g.pagePid === pagePid);
}
