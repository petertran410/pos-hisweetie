"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { useBranches } from "@/lib/hooks/useBranches";
import { SearchableSelect } from "../ui/SearchableSelect";
import { apiClient } from "@/lib/config/api";
import { VIETNAM_BANKS } from "@/lib/constants/vietnamBanks";

export function BankAccountFormModal({
  bankAccount,
  onClose,
}: {
  bankAccount?: any;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: branches } = useBranches();
  const [activeTab, setActiveTab] = useState<"info" | "scope">("info");

  const [formData, setFormData] = useState({
    accountNumber: "",
    bankCode: "",
    bankName: "",
    accountHolder: "",
    note: "",
    scope: "all",
    branchIds: [] as number[],
    vpsgCashFund: false,
  });

  useEffect(() => {
    if (bankAccount) {
      setFormData({
        accountNumber: bankAccount.accountNumber || "",
        bankCode: bankAccount.bankCode || "",
        bankName: bankAccount.bankName || "",
        accountHolder: bankAccount.accountHolder || "",
        note: bankAccount.note || "",
        scope: bankAccount.scope || "all",
        branchIds: bankAccount.branchIds || [],
        vpsgCashFund: Boolean(bankAccount.vpsgCashFund),
      });
    }
  }, [bankAccount]);

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      if (bankAccount) {
        return apiClient.put(`/bank-accounts/${bankAccount.id}`, data);
      } else {
        return apiClient.post("/bank-accounts", data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bankAccounts"] });
      toast.success(
        bankAccount
          ? "Cập nhật tài khoản thành công"
          : "Tạo tài khoản thành công",
      );
      onClose();
    },
    onError: () => {
      toast.error("Lưu tài khoản thất bại");
    },
  });

  const handleBankChange = (code: string) => {
    const bank = VIETNAM_BANKS.find((b) => b.code === code);
    setFormData({
      ...formData,
      bankCode: code,
      bankName: bank?.name || "",
    });
  };

  const handleBranchToggle = (branchId: number) => {
    setFormData({
      ...formData,
      branchIds: formData.branchIds.includes(branchId)
        ? formData.branchIds.filter((id) => id !== branchId)
        : [...formData.branchIds, branchId],
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-bold">
            {bankAccount
              ? "Sửa tài khoản ngân hàng"
              : "Thêm tài khoản ngân hàng"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="border-b">
          <div className="flex">
            <button
              onClick={() => setActiveTab("info")}
              className={`px-6 py-3 font-medium border-b-2 ${
                activeTab === "info"
                  ? "border-brand text-brand"
                  : "border-transparent text-gray-600"
              }`}>
              Thông tin
            </button>
            <button
              onClick={() => setActiveTab("scope")}
              className={`px-6 py-3 font-medium border-b-2 ${
                activeTab === "scope"
                  ? "border-brand text-brand"
                  : "border-transparent text-gray-600"
              }`}>
              Phạm vi áp dụng
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col h-full">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {activeTab === "info" && (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Số tài khoản <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.accountNumber}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        accountNumber: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border rounded-lg"
                    placeholder="Nhập số tài khoản"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Ngân hàng <span className="text-red-500">*</span>
                  </label>
                  <SearchableSelect
                    options={VIETNAM_BANKS.map((bank) => ({
                      value: bank.code,
                      label: bank.name,
                    }))}
                    value={formData.bankCode}
                    onChange={(code) => handleBankChange(code)}
                    placeholder="Chọn ngân hàng"
                    searchPlaceholder="Tìm kiếm ngân hàng..."
                    renderOption={(option) => {
                      const bank = VIETNAM_BANKS.find(
                        (b) => b.code === option.value,
                      );
                      return (
                        <>
                          <span className="font-bold italic">{bank?.code}</span>
                          <span className="ml-2">- {option.label}</span>
                        </>
                      );
                    }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Chủ tài khoản <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.accountHolder}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        accountHolder: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border rounded-lg"
                    placeholder="Nhập tên chủ tài khoản"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Ghi chú
                  </label>
                  <textarea
                    value={formData.note}
                    maxLength={1000}
                    onChange={(e) =>
                      setFormData({ ...formData, note: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-lg resize-none"
                    rows={3}
                    placeholder="Nhập ghi chú"
                  />
                </div>

                <label className="flex items-start gap-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={formData.vpsgCashFund}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        vpsgCashFund: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand"
                  />
                  <span>
                    <span className="block text-sm font-medium">
                      Dùng cho quỹ tiền mặt VPSG
                    </span>
                    <span className="block text-xs text-gray-500">
                      Tiền vào tài khoản này không phải tiền khách: trên Biến
                      động số dư chỉ người có quyền quỹ VPSG thấy và ghi vào quỹ
                      nội bộ VPSG.
                    </span>
                  </span>
                </label>
              </>
            )}

            {activeTab === "scope" && (
              <div className="space-y-4">
                <div>
                  <label className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="scope"
                      checked={formData.scope === "all"}
                      onChange={() =>
                        setFormData({
                          ...formData,
                          scope: "all",
                          branchIds: [],
                        })
                      }
                    />
                    <div>
                      <div className="font-medium">Toàn hệ thống</div>
                      <div className="text-sm text-gray-600">
                        Áp dụng cho tất cả chi nhánh
                      </div>
                    </div>
                  </label>
                </div>

                <div>
                  <label className="flex items-start gap-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="scope"
                      checked={formData.scope === "specific"}
                      onChange={() =>
                        setFormData({ ...formData, scope: "specific" })
                      }
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="font-medium">Chi nhánh cụ thể</div>
                      <div className="text-sm text-gray-600 mb-3">
                        Chọn các chi nhánh áp dụng
                      </div>

                      {formData.scope === "specific" && (
                        <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                          {branches?.map((branch: any) => (
                            <label
                              key={branch.id}
                              className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                              <input
                                type="checkbox"
                                checked={formData.branchIds.includes(branch.id)}
                                onChange={() => handleBranchToggle(branch.id)}
                              />
                              <span className="text-sm">{branch.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  </label>
                </div>
              </div>
            )}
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
              className="px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand-dark">
              {bankAccount ? "Cập nhật" : "Tạo mới"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
