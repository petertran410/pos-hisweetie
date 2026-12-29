"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Factory } from "@/lib/api/factories";
import { newProductPriceApi } from "@/lib/api/new-product-price";
import { useAuthStore } from "@/lib/store/auth";
import { NPP_STAGE_LABEL, sendBackOptions } from "@/lib/new-product-price/constants";
import type {
  NppApplyInput,
  NppConfigInput,
  NppDecision,
  NppListParams,
  NppReference,
  NppTicketDetail,
  NppUpdateInput,
} from "@/lib/types/new-product-price";

const LIST_KEY = ["new-product-prices"];
const SUMMARY_KEY = ["new-product-price-summary"];
const detailKey = (id: number) => ["new-product-price", id];

function useReady() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  return hasHydrated && isAuthenticated;
}

export function useNewProductPrices(params: NppListParams) {
  const ready = useReady();
  return useQuery({
    queryKey: [...LIST_KEY, params],
    queryFn: () => newProductPriceApi.list(params),
    enabled: ready,
    placeholderData: (prev) => prev,
  });
}

export function useNewProductPriceSummary(params: NppListParams) {
  const ready = useReady();
  return useQuery({
    queryKey: [...SUMMARY_KEY, params],
    queryFn: () => newProductPriceApi.summary(params),
    enabled: ready,
  });
}

export function useNewProductPrice(id: number | null) {
  const ready = useReady();
  return useQuery({
    queryKey: detailKey(id ?? 0),
    queryFn: () => newProductPriceApi.get(id!),
    enabled: ready && !!id,
    // Mở phiếu luôn lấy bản mới (lịch sử gửi tin Lark ghi sau khi thao tác)
    refetchOnMount: "always",
  });
}

export function useNewProductPriceReference() {
  const ready = useReady();
  return useQuery({
    queryKey: ["new-product-price-reference"],
    queryFn: () => newProductPriceApi.reference(),
    enabled: ready,
    staleTime: 5 * 60_000,
  });
}

/** Nhà máy vừa tạo hiện ngay trong ô chọn, không chờ tải lại danh mục. */
export function useAddNppFactory() {
  const qc = useQueryClient();
  return (f: Factory) => {
    qc.setQueryData<NppReference>(["new-product-price-reference"], (old) =>
      old
        ? {
            ...old,
            factories: [
              ...old.factories.filter((m) => m.id !== f.id),
              {
                id: f.id,
                code: f.code ?? null,
                name: f.name,
                supplierId: f.supplierId ?? null,
                currency: f.currency ?? null,
              },
            ].sort((a, b) => a.name.localeCompare(b.name, "vi")),
          }
        : old,
    );
    qc.invalidateQueries({ queryKey: ["new-product-price-reference"] });
  };
}

export function useNewProductPriceConfig(enabled = true) {
  const ready = useReady();
  return useQuery({
    queryKey: ["new-product-price-config"],
    queryFn: () => newProductPriceApi.getConfig(),
    enabled: ready && enabled,
  });
}

export function useNppApplyPreview(
  id: number,
  enabled: boolean,
  productCode?: string,
) {
  return useQuery({
    queryKey: ["new-product-price-apply-preview", id, productCode ?? null],
    queryFn: () => newProductPriceApi.applyPreview(id, productCode),
    enabled,
  });
}

/** Ghi kết quả chi tiết mới vào cache + làm mới danh sách & bộ đếm. */
function useRefresh() {
  const qc = useQueryClient();
  return (detail?: NppTicketDetail | null) => {
    if (detail) {
      qc.setQueryData(detailKey(detail.id), detail);
      // Tin Lark gửi nền sau khi lưu → tải lại để hiện kết quả gửi trong lịch sử
      setTimeout(
        () => qc.invalidateQueries({ queryKey: detailKey(detail.id) }),
        3000,
      );
    }
    qc.invalidateQueries({ queryKey: LIST_KEY });
    qc.invalidateQueries({ queryKey: SUMMARY_KEY });
  };
}

const errorToast = (fallback: string) => (e: Error) =>
  toast.error(e.message || fallback);

export function useCreateNewProductPrice() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NppUpdateInput & { submit?: boolean }) =>
      newProductPriceApi.create(body),
    onSuccess: (d, body) => {
      refresh(d);
      toast.success(
        body.submit
          ? `Đã tạo ${d.code} và gửi Phòng Thu Mua`
          : `Đã lưu nháp ${d.code}`,
      );
    },
    onError: errorToast("Không tạo được đề xuất"),
  });
}

export function useUpdateNewProductPrice(id: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NppUpdateInput) => newProductPriceApi.update(id, body),
    onSuccess: (d) => {
      refresh(d);
      toast.success("Đã lưu");
    },
    onError: errorToast("Không lưu được"),
  });
}

export type NppAdvance = "save" | "complete" | "sendKtt";

/**
 * Modal Xử lý bước: lưu trường đã đổi rồi (tuỳ chọn) chuyển bước / gửi KTT, chỉ 1 toast.
 * Lưu được mà chuyển bước lỗi → vẫn làm mới phiếu để không mất phần đã lưu.
 */
export function useNppSaveAndAdvance(id: number) {
  const refresh = useRefresh();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      patch,
      then,
    }: {
      patch: NppUpdateInput;
      then: NppAdvance;
    }) => {
      let detail: NppTicketDetail | null = null;
      if (Object.keys(patch).length) {
        detail = await newProductPriceApi.update(id, patch);
      }
      try {
        if (then === "complete") detail = await newProductPriceApi.complete(id);
        if (then === "sendKtt") detail = await newProductPriceApi.sendKtt(id);
      } catch (e) {
        if (!detail) throw e;
        refresh(detail);
        throw new Error(
          `Đã lưu, nhưng chưa chuyển được: ${(e as Error).message}`,
        );
      }
      return detail;
    },
    onSuccess: (detail, { then }) => {
      refresh(detail);
      qc.invalidateQueries({
        queryKey: ["new-product-price-apply-preview", id],
      });
      toast.success(
        then === "complete" && detail
          ? `Đã chuyển sang ${NPP_STAGE_LABEL[detail.stage]}`
          : then === "sendKtt"
            ? "Đã lưu và gửi Kế toán trưởng duyệt"
            : "Đã lưu",
      );
    },
    onError: errorToast("Không lưu được"),
  });
}

/** Người có thể tag xem lại phiếu (chỉ tải khi mở modal). */
export function useNppReviewCandidates(enabled: boolean) {
  return useQuery({
    queryKey: ["new-product-price-review-candidates"],
    queryFn: () => newProductPriceApi.reviewCandidates(),
    enabled,
  });
}

/** Các thao tác chuyển bước trên 1 phiếu (mỗi hàm 1 mutation). */
export function useNppActions(id: number) {
  const refresh = useRefresh();
  const qc = useQueryClient();
  const done = (msg: string) => (d: NppTicketDetail) => {
    refresh(d);
    qc.invalidateQueries({ queryKey: ["new-product-price-apply-preview", id] });
    toast.success(msg);
  };
  return {
    complete: useMutation({
      mutationFn: () => newProductPriceApi.complete(id),
      onSuccess: done("Đã hoàn tất bước"),
      onError: errorToast("Không hoàn tất được"),
    }),
    sendBack: useMutation({
      mutationFn: (v: { reason: string; toStage: string }) =>
        newProductPriceApi.sendBack(id, v.reason, v.toStage),
      onSuccess: (d) =>
        done(`Đã trả về ${sendBackOptions([d.stage])[0].label}`)(d),
      onError: errorToast("Không trả về được"),
    }),
    sendKtt: useMutation({
      mutationFn: () => newProductPriceApi.sendKtt(id),
      onSuccess: done("Đã gửi Kế toán trưởng duyệt"),
      onError: errorToast("Không gửi được"),
    }),
    kttDecision: useMutation({
      mutationFn: (v: { decision: NppDecision; note?: string }) =>
        newProductPriceApi.kttDecision(id, v.decision, v.note),
      onSuccess: done("Đã ghi quyết định của Kế toán trưởng"),
      onError: errorToast("Không ghi được"),
    }),
    ceoDecision: useMutation({
      mutationFn: (v: {
        decision: NppDecision;
        note?: string;
        end?: boolean;
        toStage?: string;
      }) =>
        newProductPriceApi.ceoDecision(
          id,
          v.decision,
          v.note,
          v.end,
          v.toStage,
        ),
      onSuccess: done("Đã ghi quyết định của CEO"),
      onError: errorToast("Không ghi được"),
    }),
    apply: useMutation({
      mutationFn: (body: NppApplyInput) => newProductPriceApi.apply(id, body),
      onSuccess: (d, body) =>
        done(
          `${body.fields ? "Đã cập nhật" : "Đã tạo"} sản phẩm ${d.productCode ?? ""}`,
        )(d),
      onError: errorToast("Không áp dụng được"),
    }),
    requestReview: useMutation({
      mutationFn: (v: { content: string; mentionUserIds: number[] }) =>
        newProductPriceApi.requestReview(id, v),
      onSuccess: (r) => {
        refresh(r.ticket);
        if (r.failed || r.groupError) {
          toast.warning(
            `Đã gửi ${r.sent} tin riêng${r.failed ? `, ${r.failed} tin lỗi` : ""}${r.groupError ? "; chưa gửi được vào nhóm Lark" : ""} — xem ở Trao đổi & lịch sử`,
          );
        } else {
          toast.success(`Đã nhắc ${r.sent} người xem lại`);
        }
      },
      onError: errorToast("Không gửi được"),
    }),
    end: useMutation({
      mutationFn: (reason: string) => newProductPriceApi.end(id, reason),
      onSuccess: done("Đã kết thúc phiếu"),
      onError: errorToast("Không kết thúc được"),
    }),
    comment: useMutation({
      mutationFn: (content: string) => newProductPriceApi.comment(id, content),
      onSuccess: (events) => {
        qc.setQueryData<NppTicketDetail>(detailKey(id), (old) =>
          old ? { ...old, events } : old,
        );
      },
      onError: errorToast("Không gửi được bình luận"),
    }),
  };
}

export function useUpdateNppConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NppConfigInput) => newProductPriceApi.updateConfig(body),
    onSuccess: (cfg) => {
      qc.setQueryData(["new-product-price-config"], cfg);
      qc.invalidateQueries({ queryKey: ["new-product-price-reference"] });
      qc.invalidateQueries({ queryKey: ["new-product-price"] });
      toast.success("Đã lưu cấu hình");
    },
    onError: errorToast("Không lưu được cấu hình"),
  });
}

export function useRunNppReminders() {
  return useMutation({
    mutationFn: (stage?: string) => newProductPriceApi.runReminders(stage),
    onSuccess: (res) => {
      const sent = Object.values(res).reduce((s, r) => s + r.recipients, 0);
      toast.success(`Đã gửi nhắc việc tới ${sent} lượt người nhận`);
    },
    onError: errorToast("Không gửi được nhắc việc"),
  });
}
