import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { carriersApi } from "@/lib/api/carriers";
import type { CarrierInput, CarrierQuery } from "@/lib/types/carrier";

const KEY = "carriers";

export function useCarriers(q: CarrierQuery) {
  return useQuery({
    queryKey: [KEY, q],
    queryFn: () => carriersApi.list(q),
    placeholderData: keepPreviousData,
  });
}

export function useSaveCarrier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: CarrierInput }) =>
      id ? carriersApi.update(id, data) : carriersApi.create(data),
    onSuccess: (saved, v) => {
      qc.invalidateQueries({ queryKey: [KEY] });
      toast.success(v.id ? `Đã cập nhật chành ${saved.code}` : `Đã thêm chành ${saved.code}`);
    },
    onError: (e: Error) => toast.error(e.message || "Không lưu được chành xe"),
  });
}

export function useDeleteCarrier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => carriersApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [KEY] });
      toast.success("Đã xoá chành xe");
    },
    onError: (e: Error) => toast.error(e.message || "Không xoá được chành xe"),
  });
}

export function useGeocodeCarriers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: carriersApi.geocodeMissing,
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: [KEY] });
      toast.success(
        `Đã lấy toạ độ ${r.updated}/${r.checked} chành${r.remaining ? ` · còn ${r.remaining} chành chưa có toạ độ` : ""}`
      );
    },
    onError: (e: Error) => toast.error(e.message || "Không lấy được toạ độ"),
  });
}
