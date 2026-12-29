import type { Recipe } from "@/lib/api/recipes";
import { confirmAction } from "@/lib/chat/confirm";
import { useArchiveRecipe, useDeleteRecipe, usePublishRecipe, useRestoreRecipe, useUnpublishRecipe } from "@/lib/hooks/useRecipes";

type Kind = "publish" | "unpublish" | "archive" | "restore" | "delete";

const COPY: Record<Kind, { title: string; text: string; confirm: string; danger?: boolean }> = {
  publish: {
    title: "Công khai công thức?",
    text: "Khách hàng sẽ xem được công thức này trên trang công thức.",
    confirm: "Công khai",
  },
  unpublish: {
    title: "Ngừng công khai?",
    text: "Công thức chuyển về bản nháp, khách hàng không xem được nữa.",
    confirm: "Ngừng công khai",
  },
  archive: {
    title: "Lưu trữ công thức?",
    text: "Công thức không còn trong danh sách đang dùng và khách hàng không xem được nữa.",
    confirm: "Lưu trữ",
  },
  restore: {
    title: "Khôi phục công thức?",
    text: "Công thức trở lại trạng thái trước khi lưu trữ. Nếu trước đó đang công khai thì khách hàng sẽ xem lại được.",
    confirm: "Khôi phục",
  },
  delete: { title: "Xóa công thức?", text: "Thao tác này không thể hoàn tác.", confirm: "Xóa", danger: true },
};

/** Đổi trạng thái công thức, luôn hỏi xác nhận trước. Trả về true khi đã làm xong. */
export function useRecipeActions() {
  const mutations = {
    publish: usePublishRecipe(),
    unpublish: useUnpublishRecipe(),
    archive: useArchiveRecipe(),
    restore: useRestoreRecipe(),
    delete: useDeleteRecipe(),
  };
  const busy = Object.values(mutations).some((mutation) => mutation.isPending);

  const run = async (kind: Kind, recipe: Pick<Recipe, "id">) => {
    const copy = COPY[kind];
    if (!(await confirmAction(copy.text, { title: copy.title, confirmText: copy.confirm, danger: copy.danger }))) return false;
    try {
      if (kind === "publish") await mutations.publish.mutateAsync({ id: recipe.id });
      else await mutations[kind].mutateAsync(recipe.id);
      return true;
    } catch {
      return false; // hook đã báo lỗi bằng toast
    }
  };

  return { run, busy };
}
