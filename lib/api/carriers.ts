import { apiClient } from "@/lib/config/api";
import type { Carrier, CarrierInput, CarrierListResult, CarrierQuery } from "@/lib/types/carrier";

export const carriersApi = {
  list: (q: CarrierQuery): Promise<CarrierListResult> => apiClient.get("/carriers", q),
  create: (data: CarrierInput): Promise<Carrier> => apiClient.post("/carriers", data),
  update: (id: number, data: CarrierInput): Promise<Carrier> => apiClient.put(`/carriers/${id}`, data),
  remove: (id: number): Promise<{ ok: true }> => apiClient.delete(`/carriers/${id}`),
  /** Lấy toạ độ cho các chành chưa có (tối đa 50 chành / lần) */
  geocodeMissing: (): Promise<{ checked: number; updated: number; remaining: number }> =>
    apiClient.post("/carriers/geocode-missing"),
};
