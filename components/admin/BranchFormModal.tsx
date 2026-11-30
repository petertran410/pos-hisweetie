"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { apiClient } from "@/lib/config/api";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

/** "10.80123, 106.63456" (copy từ Google Maps) → toạ độ; trống → null; sai định dạng → undefined */
function parseCoords(
  text: string
): { latitude: number; longitude: number } | null | undefined {
  const t = text.trim();
  if (!t) return null;
  const m = t.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return undefined;
  const latitude = Number(m[1]);
  const longitude = Number(m[2]);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  return { latitude, longitude };
}

interface BranchFormModalProps {
  branch?: any;
  onClose: () => void;
}

export function BranchFormModal({ branch, onClose }: BranchFormModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    contactNumber: "",
    subContactNumber: "",
    email: "",
    address: "",
    isActive: true,
    isPurchasingHub: false,
    transferLeadtimeColdMin: undefined as number | undefined,
    transferLeadtimeColdMax: undefined as number | undefined,
    transferLeadtimeNormalMin: undefined as number | undefined,
    transferLeadtimeNormalMax: undefined as number | undefined,
  });
  const [coords, setCoords] = useState("");
  const parsedCoords = parseCoords(coords);

  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (
      data: typeof formData & {
        latitude: number | null;
        longitude: number | null;
      }
    ) => {
      if (branch) {
        return apiClient.put(`/branches/${branch.id}`, data);
      }
      return apiClient.post("/branches", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      toast.success(
        branch ? "Cập nhật chi nhánh thành công" : "Tạo chi nhánh thành công"
      );
      onClose();
    },
    onError: (error: any) => {
      toast.error(error.message || "Lưu chi nhánh thất bại");
    },
  });

  useEffect(() => {
    if (branch) {
      setFormData({
        name: branch.name || "",
        code: branch.code || "",
        contactNumber: branch.contactNumber || "",
        subContactNumber: branch.subContactNumber || "",
        email: branch.email || "",
        address: branch.address || "",
        isActive: branch.isActive ?? true,
        isPurchasingHub: branch.isPurchasingHub ?? false,
        transferLeadtimeColdMin: branch.transferLeadtimeColdMin ?? undefined,
        transferLeadtimeColdMax: branch.transferLeadtimeColdMax ?? undefined,
        transferLeadtimeNormalMin: branch.transferLeadtimeNormalMin ?? undefined,
        transferLeadtimeNormalMax: branch.transferLeadtimeNormalMax ?? undefined,
      });
      setCoords(
        branch.latitude != null && branch.longitude != null
          ? `${branch.latitude}, ${branch.longitude}`
          : ""
      );
    }
  }, [branch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedCoords === undefined) {
      toast.error(
        "Toạ độ không đúng định dạng: vĩ độ, kinh độ (vd 10.80123, 106.63456)"
      );
      return;
    }
    mutation.mutate({
      ...formData,
      latitude: parsedCoords?.latitude ?? null,
      longitude: parsedCoords?.longitude ?? null,
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-bold">
            {branch ? "Sửa chi nhánh" : "Thêm chi nhánh mới"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Tên chi nhánh <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="Nhập tên chi nhánh"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Mã chi nhánh
                </label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) =>
                    setFormData({ ...formData, code: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="Mã tự động nếu để trống"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Số điện thoại
                </label>
                <input
                  type="tel"
                  value={formData.contactNumber}
                  onChange={(e) =>
                    setFormData({ ...formData, contactNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="0123456789"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="email@example.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Địa chỉ</label>
              <textarea
                value={formData.address}
                maxLength={1000}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
                rows={3}
                placeholder="Nhập địa chỉ chi nhánh"
              />
            </div>

            <div>
              <label
                htmlFor="branchCoords"
                className="block text-sm font-medium mb-1">
                Toạ độ kho
              </label>
              <input
                id="branchCoords"
                type="text"
                inputMode="decimal"
                value={coords}
                onChange={(e) => setCoords(e.target.value)}
                aria-invalid={parsedCoords === undefined}
                aria-describedby="branchCoordsHelp"
                className={`w-full px-3 py-2 border rounded-lg ${parsedCoords === undefined ? "border-red-500" : ""}`}
                placeholder="Vĩ độ, kinh độ — vd 10.80123, 106.63456"
              />
              <p id="branchCoordsHelp" className="mt-1 text-xs text-gray-500">
                {parsedCoords === undefined ? (
                  <span className="text-red-600">
                    Sai định dạng: nhập vĩ độ, kinh độ (vd 10.80123, 106.63456).
                  </span>
                ) : (
                  <>
                    Google Maps: chuột phải vào vị trí kho → bấm dòng toạ độ để
                    sao chép, rồi dán vào đây.
                    {parsedCoords && (
                      <>
                        {" "}
                        <a
                          href={`https://www.google.com/maps?q=${parsedCoords.latitude},${parsedCoords.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-brand hover:underline">
                          Xem trên bản đồ
                        </a>
                      </>
                    )}
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isActive"
                checked={formData.isActive}
                onChange={(e) =>
                  setFormData({ ...formData, isActive: e.target.checked })
                }
                className="w-4 h-4"
              />
              <label htmlFor="isActive" className="text-sm font-medium">
                Kích hoạt chi nhánh
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 p-6 border-t bg-gray-50">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-lg hover:bg-gray-100">
              Hủy
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50">
              {mutation.isPending
                ? "Đang lưu..."
                : branch
                  ? "Cập nhật"
                  : "Tạo mới"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
