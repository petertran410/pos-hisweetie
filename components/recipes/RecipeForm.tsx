"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import {
  ArrowLeft,
  AlertCircle,
  ExternalLink,
  EyeOff,
  FlaskConical,
  Globe,
  Info,
  MessageCircle,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  RecipeIngredientPayload,
  RecipeMediaPayload,
  RecipePayload,
  RecipeStepPayload,
  RecipeType,
  recipesApi,
} from "@/lib/api/recipes";
import {
  useCreateRecipe,
  useCreateRecipeCategory,
  usePublishRecipe,
  useRecipe,
  useRecipeCategories,
  useUpdateRecipe,
} from "@/lib/hooks/useRecipes";
import { useCan } from "@/lib/hooks/useCan";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { RecipeComments } from "@/components/recipes/RecipeComments";
import { RecipeImages } from "@/components/recipes/RecipeImages";
import { RecipeIngredientsEditor } from "@/components/recipes/RecipeIngredientsEditor";
import { NumericInput } from "@/components/ui/NumericInput";
import { useRecipeActions } from "@/lib/hooks/useRecipeActions";
import { confirmAction } from "@/lib/chat/confirm";
import { RECIPE_STATUS_COLOR, RECIPE_STATUS_LABEL, RECIPE_TYPE_LABEL, publicRecipePath } from "@/lib/recipes/cost";
import { normalizeIngredientUnit } from "@/lib/recipes/units";
import { filterVideoFiles, VIDEO_ALLOWED_MIMES } from "@/lib/utils/video-validation";

interface Props {
  mode: "create" | "edit";
  recipeId?: number;
  initialForm?: RecipePayload;
  initialDirty?: boolean;
  workspaceTabs?: ReactNode;
  workspaceStatus?: ReactNode;
  registerSave?: (handler: () => void) => void;
  onFormChange?: (form: RecipePayload) => void;
  onDirtyChange?: (isDirty: boolean) => void;
  onSaveSuccess?: (recipeId: number) => void;
  onLeave?: () => void;
}

interface FormErrors {
  name?: string;
  quantity?: string;
  unit?: string;
  ingredients?: Record<number, string>;
}

type Tab = "info" | "recipe" | "comment";

export const createEmptyRecipeForm = (): RecipePayload => ({
  code: "",
  name: "",
  type: "FINISHED_PRODUCT",
  categoryId: null,
  outputProductId: null,
  description: "",
  quantity: 1,
  quantityUnit: "ml",
  unit: "ly",
  storage: "",
  ingredients: [],
  steps: [],
  media: [],
});

const inputClass =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-50 disabled:text-gray-500";
const lineClass = `${inputClass} h-[42px]`;
const labelClass = "mb-1 block text-sm font-medium text-gray-700";
const outlineButton =
  "flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50";
const TYPE_OPTIONS = Object.entries(RECIPE_TYPE_LABEL).map(([value, label]) => ({ value, label }));
const QUANTITY_UNIT_OPTIONS = [
  { value: "ml", label: "ml" },
  { value: "gram", label: "gram" },
];

export function RecipeForm({
  mode,
  recipeId,
  initialForm,
  initialDirty = false,
  workspaceTabs,
  workspaceStatus,
  registerSave,
  onFormChange,
  onDirtyChange,
  onSaveSuccess,
  onLeave,
}: Props) {
  const router = useRouter();
  const {
    data: existing,
    isLoading,
    isError,
    refetch,
  } = useRecipe(mode === "edit" ? recipeId : undefined);
  const { data: categories = [] } = useRecipeCategories();
  const createRecipe = useCreateRecipe();
  const updateRecipe = useUpdateRecipe();
  const publishRecipe = usePublishRecipe();
  const { run: runAction, busy: actionBusy } = useRecipeActions();
  const createCategory = useCreateRecipeCategory();
  const canUpdate = useCan("recipes", "update");
  const canPublish = useCan("recipes", "publish");
  const canViewCost = useCan("recipes", "view_cost");
  const editable = mode === "create" || canUpdate;
  const [activeTab, setActiveTab] = useState<Tab>("info");
  const [form, setForm] = useState<RecipePayload>(() =>
    initialForm ? initialForm : createEmptyRecipeForm(),
  );
  const [isDirty, setIsDirty] = useState(initialDirty);
  const [publishing, setPublishing] = useState(false);
  const [recipeUnits, setRecipeUnits] = useState(["ly", "can", "khay", "nồi"]);
  const [uploadingMedia, setUploadingMedia] = useState({
    IMAGE: false,
    VIDEO: false,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const nameInputRef = useRef<HTMLInputElement>(null);
  const onFormChangeRef = useRef(onFormChange);
  const onDirtyChangeRef = useRef(onDirtyChange);
  const saveRef = useRef<() => void>(() => {});
  onFormChangeRef.current = onFormChange;
  onDirtyChangeRef.current = onDirtyChange;

  useEffect(() => {
    registerSave?.(() => saveRef.current());
  }, [registerSave]);

  useEffect(() => {
    if (mode === "create") onFormChangeRef.current?.(form);
  }, [form, mode]);

  useEffect(() => {
    if (mode === "create") onDirtyChangeRef.current?.(isDirty);
  }, [isDirty, mode]);

  useEffect(() => {
    if (!existing) return;
    const version = existing;
    setForm({
      code: existing.code,
      name: existing.name,
      type: existing.type,
      categoryId: existing.categoryId || null,
      outputProductId: existing.outputProductId || null,
      description: existing.description || "",
      quantity: existing.quantity == null ? 1 : Number(existing.quantity),
      quantityUnit: existing.quantityUnit || "ml",
      unit: existing.unit || "ly",
      storage: existing.storage || "",
      changeNote: version?.changeNote || "",
      ingredients: (version?.ingredients || []).map((row) => ({
        ...row,
        quantity: Number(row.quantity),
        unit: normalizeIngredientUnit(row.unit || row.customUnit),
        customUnit:
          row.sourceType === "CUSTOM"
            ? normalizeIngredientUnit(row.customUnit || row.unit)
            : row.customUnit,
        customPrice:
          row.customPrice == null ? undefined : Number(row.customPrice),
      })),
      steps: version?.steps || [],
      media: version?.images || [],
    });
    if (existing.unit)
      setRecipeUnits((units) =>
        units.includes(existing.unit!) ? units : [...units, existing.unit!],
      );
    setIsDirty(false);
  }, [existing, canUpdate]);

  // Create mode tự lưu nháp vào localStorage nên không cần cảnh báo mất dữ liệu.
  useEffect(() => {
    if (mode === "create") return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [isDirty, mode]);

  const setField = <K extends keyof RecipePayload>(
    key: K,
    value: RecipePayload[K],
  ) =>
    setForm((current) => {
      const next = { ...current, [key]: value };
      setIsDirty(true);
      return next;
    });

  const cleanPayload = (): RecipePayload => {
    const payload: RecipePayload = {
      name: form.name.trim(),
      type: form.type,
      categoryId: form.categoryId || undefined,
      outputProductId: form.outputProductId || undefined,
      description: form.description?.trim() || undefined,
      quantity: form.quantity ?? null,
      quantityUnit: form.quantityUnit || null,
      unit: form.unit?.trim() || null,
      storage: form.storage?.trim() || null,
      ingredients: (form.ingredients || []).map((row, index) => ({
        sourceType: row.sourceType,
        productId: row.sourceType === "PRODUCT" ? row.productId : undefined,
        recipeReferenceId:
          row.sourceType === "SEMI_FINISHED"
            ? row.recipeReferenceId
            : undefined,
        ingredientId:
          row.sourceType === "CUSTOM" ? row.ingredientId : undefined,
        customName:
          row.sourceType === "CUSTOM" ? row.customName?.trim() : undefined,
        customUnit:
          row.sourceType === "CUSTOM" ? row.customUnit || row.unit : undefined,
        customPrice:
          row.sourceType === "CUSTOM" ? (row.customPrice ?? 0) : undefined,
        quantity: Number(row.quantity),
        unit: row.unit?.trim() || undefined,
        includeInCost: row.includeInCost !== false,
        isInternal: row.isInternal || false,
        isTemporary: row.isTemporary || false,
        note: row.note?.trim() || undefined,
        sortOrder: index,
      })),
      steps: (form.steps || []).map((row, index) => ({
        title: row.title?.trim() || undefined,
        content: row.content.trim(),
        tools: row.tools,
        notes: row.notes?.trim() || undefined,
        sortOrder: index,
      })),
      media: (form.media || []).map((row, index) => ({
        mediaType: row.mediaType,
        fileUrl: row.fileUrl,
        fileName: row.fileName,
        mimeType: row.mimeType,
        altText: row.altText,
        sortOrder: index,
      })),
    };

    // Mã chỉ được gửi khi tạo mới; update giữ mã recipe bất biến.
    if (mode === "create") {
      payload.code = form.code?.trim() || undefined;
      if (form.changeNote?.trim()) {
        payload.changeNote = form.changeNote.trim();
      }
    }
    return payload;
  };

  const ingredientError = (row: RecipeIngredientPayload) => {
    if (!row.quantity || row.quantity <= 0)
      return "Định lượng nguyên liệu phải lớn hơn 0";
    if (row.sourceType === "PRODUCT" && !row.productId)
      return "Hãy chọn sản phẩm";
    if (row.sourceType === "SEMI_FINISHED" && !row.recipeReferenceId)
      return "Hãy chọn công thức bán thành phẩm";
    if (row.sourceType === "CUSTOM" && !row.customName?.trim())
      return "Hãy nhập tên nguyên liệu ngoài";
    return null;
  };

  const collectErrors = (): FormErrors => {
    const next: FormErrors = {};
    if (!form.name.trim()) next.name = "Tên công thức không được để trống";
    if (!form.quantity || form.quantity <= 0)
      next.quantity = "Định lượng công thức phải lớn hơn 0";
    else if (!form.quantityUnit)
      next.quantity = "Đơn vị định lượng không được để trống";
    if (!form.unit?.trim()) next.unit = "Đơn vị công thức không được để trống";
    const rows: Record<number, string> = {};
    (form.ingredients || []).forEach((row, index) => {
      const error = ingredientError(row);
      if (error) rows[index] = error;
    });
    if (Object.keys(rows).length) next.ingredients = rows;
    return next;
  };

  const firstErrorMessage = (found: FormErrors) => {
    if (found.name) return found.name;
    if (found.quantity) return found.quantity;
    if (found.unit) return found.unit;
    const rows = found.ingredients;
    if (!rows) return null;
    const index = Number(Object.keys(rows)[0]);
    return `Nguyên liệu ${index + 1}: ${rows[index]}`;
  };

  const validateField = (field: "name" | "quantity" | "unit") => {
    const found = collectErrors();
    setErrors((current) => ({ ...current, [field]: found[field] }));
  };

  const validateIngredientRow = (index: number) => {
    const row = (form.ingredients || [])[index];
    if (!row) return;
    const error = ingredientError(row);
    setErrors((current) => {
      const rows = { ...(current.ingredients || {}) };
      if (error) rows[index] = error;
      else delete rows[index];
      return { ...current, ingredients: rows };
    });
  };

  const save = async () => {
    const found = collectErrors();
    const error = firstErrorMessage(found);
    if (error) {
      setErrors(found);
      if (found.name) nameInputRef.current?.focus();
      return toast.error(error);
    }
    setErrors({});
    try {
      if (mode === "create") {
        const created = await createRecipe.mutateAsync(cleanPayload());
        setIsDirty(false);
        if (onSaveSuccess) onSaveSuccess(created.id);
        else router.replace(`/san-pham/pha-che/${created.id}`);
      } else {
        await updateRecipe.mutateAsync({ id: recipeId!, data: cleanPayload() });
        setIsDirty(false);
      }
    } catch {}
  };

  const publish = async () => {
    if (!recipeId) return;
    const found = collectErrors();
    const error = firstErrorMessage(found);
    if (error) {
      setErrors(found);
      return toast.error(error);
    }
    if (!(form.ingredients || []).length)
      return toast.error("Công thức phải có ít nhất một nguyên liệu");
    const confirmed = await confirmAction(
      isDirty
        ? "Thay đổi được lưu lại và khách hàng sẽ xem được công thức này."
        : "Khách hàng sẽ xem được công thức này trên trang công thức.",
      { title: "Công khai công thức?", confirmText: "Công khai" },
    );
    if (!confirmed) return;
    setPublishing(true);
    try {
      if (editable)
        await updateRecipe.mutateAsync({ id: recipeId, data: cleanPayload() });
      await publishRecipe.mutateAsync({
        id: recipeId,
        changeNote: form.changeNote || undefined,
      });
      setIsDirty(false);
    } catch {
    } finally {
      setPublishing(false);
    }
  };

  saveRef.current = () => {
    const busy = createRecipe.isPending || updateRecipe.isPending || publishing;
    if (!editable || busy || !isDirty) return;
    void save();
  };

  const leaveForm = async () => {
    if (onLeave) return onLeave();
    if (!isDirty) return router.push("/san-pham/pha-che");
    const confirmed = await confirmAction("Nếu rời trang, các thay đổi này sẽ bị mất.", {
      title: "Có thay đổi chưa lưu",
      confirmText: "Rời trang",
      danger: true,
    });
    if (confirmed) {
      setIsDirty(false);
      router.push("/san-pham/pha-che");
    }
  };

  const addIngredient = () => {
    setField("ingredients", [
      ...(form.ingredients || []),
      {
        sourceType: "PRODUCT",
        quantity: 1,
        unit: "gram",
        includeInCost: true,
      },
    ]);
  };
  const updateIngredient = (
    index: number,
    patch: Partial<RecipeIngredientPayload>,
  ) => {
    const rows = [...(form.ingredients || [])];
    rows[index] = { ...rows[index], ...patch };
    setIsDirty(true);
    setField("ingredients", rows);
  };
  const removeIngredient = (index: number) =>
    setField(
      "ingredients",
      (form.ingredients || []).filter((_, i) => i !== index),
    );
  const moveIngredient = (from: number, to: number) => {
    const rows = [...(form.ingredients || [])];
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= rows.length ||
      to >= rows.length
    )
      return;
    const [moved] = rows.splice(from, 1);
    rows.splice(to, 0, moved);
    setField("ingredients", rows);
  };

  const addStep = () =>
    setField("steps", [
      ...(form.steps || []),
      { title: "", content: "" },
    ]);
  const updateStep = (index: number, patch: Partial<RecipeStepPayload>) => {
    const rows = [...(form.steps || [])];
    rows[index] = { ...rows[index], ...patch };
    setIsDirty(true);
    setField("steps", rows);
  };

  const createCategoryQuickly = async () => {
    const result = await Swal.fire({
      title: "Tạo nhóm công thức",
      input: "text",
      inputLabel: "Tên nhóm",
      inputPlaceholder: "VD: Trà trái cây",
      showCancelButton: true,
      confirmButtonText: "Tạo nhóm",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#00B7CC",
      inputValidator: (value) =>
        value.trim() ? undefined : "Tên nhóm không được để trống",
    });
    if (!result.isConfirmed) return;
    try {
      const category = await createCategory.mutateAsync({
        name: result.value.trim(),
        type: form.type,
      });
      setField("categoryId", category.id);
    } catch {}
  };

  const createRecipeUnit = async () => {
    const result = await Swal.fire({
      title: "Thêm đơn vị",
      input: "text",
      inputLabel: "Tên đơn vị",
      inputPlaceholder: "VD: bình",
      showCancelButton: true,
      confirmButtonText: "Thêm",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#00B7CC",
      inputValidator: (value) =>
        value.trim() ? undefined : "Đơn vị không được để trống",
    });
    if (!result.isConfirmed) return;
    const unit = result.value.trim().toLowerCase();
    setRecipeUnits((units) =>
      units.includes(unit) ? units : [...units, unit],
    );
    setField("unit", unit);
  };

  const uploadMedia = async (files: File[], mediaType: "IMAGE" | "VIDEO") => {
    if (!files.length) return;
    let payload = files;
    if (mediaType === "VIDEO") {
      const { accepted } = await filterVideoFiles(files);
      payload = accepted.map((entry) => entry.file);
      if (!payload.length) return;
    }
    setUploadingMedia((current) => ({ ...current, [mediaType]: true }));
    try {
      const result = await recipesApi.uploadMedia(payload);
      const uploaded: RecipeMediaPayload[] = result.items.map((item) => ({
        mediaType,
        fileUrl: item.url,
        fileName: item.originalname,
        mimeType: item.mimetype,
      }));
      setForm((current) => {
        const next = {
          ...current,
          media: [...(current.media || []), ...uploaded],
        };
        setIsDirty(true);
        return next;
      });
      if (result.errors.length)
        toast.error(`${result.errors.length} file không upload được`);
      if (uploaded.length) toast.success(`Đã upload ${uploaded.length} file`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Không thể upload media",
      );
    } finally {
      setUploadingMedia((current) => ({ ...current, [mediaType]: false }));
    }
  };

  const removeMedia = (index: number) =>
    setField(
      "media",
      (form.media || []).filter((_, itemIndex) => itemIndex !== index),
    );

  if (mode === "edit" && isLoading) {
    return (
      <div className="h-full space-y-4 bg-[var(--dt-color-canvas)] p-4" aria-busy="true" aria-label="Đang tải công thức">
        <div className="h-14 animate-pulse rounded-xl bg-white" />
        <div className="h-64 animate-pulse rounded-xl bg-white" />
        <div className="h-40 animate-pulse rounded-xl bg-white" />
      </div>
    );
  }

  if (mode === "edit" && (isError || !existing)) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--dt-color-canvas)] p-6">
        <div className="max-w-md rounded-xl border bg-white p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-3 text-lg font-semibold text-gray-900">Không thể mở công thức</h1>
          <p className="mt-1 text-sm text-gray-500">Công thức không còn tồn tại hoặc kết nối đang gián đoạn.</p>
          <div className="mt-5 flex justify-center gap-2">
            <button type="button" onClick={() => refetch()} className={outlineButton}>
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => router.push("/san-pham/pha-che")}
              className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-dark">
              Quay lại danh sách
            </button>
          </div>
        </div>
      </div>
    );
  }

  const saving = createRecipe.isPending || updateRecipe.isPending;
  const isEdit = mode === "edit";
  const publicPath = existing ? publicRecipePath(existing) : null;
  const ingredients = form.ingredients || [];
  const steps = form.steps || [];
  // Điện thoại: mỗi lần một phần (thanh dưới cùng). Từ md trở lên hiện đủ trên một trang.
  const onlyOnTab = (tab: Tab) => (isEdit && activeTab !== tab ? "hidden md:block" : "");
  const tabs: Array<{ key: Tab; label: string; icon: typeof Info }> = [
    { key: "info", label: "Thông tin", icon: Info },
    { key: "recipe", label: "Công thức", icon: FlaskConical },
    { key: "comment", label: "Bình luận", icon: MessageCircle },
  ];

  return (
    <div className={`h-full min-h-0 overflow-y-auto bg-[var(--dt-color-canvas)] ${isEdit ? "pb-20 md:pb-0" : ""}`}>
      <header className="sticky top-0 z-20 border-b bg-white">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 md:flex-nowrap">
          <button type="button" onClick={leaveForm} aria-label="Quay lại danh sách công thức" className="rounded-lg p-2 text-gray-600 hover:bg-gray-100">
            <ArrowLeft className="h-5 w-5" />
          </button>
          {isEdit ? (
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-semibold text-gray-900">{existing?.name}</h1>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-gray-500">
                {existing && (
                  <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-medium ${RECIPE_STATUS_COLOR[existing.status]}`}>
                    {RECIPE_STATUS_LABEL[existing.status]}
                  </span>
                )}
                <span className="hidden sm:inline">{existing?.code}</span>
              </div>
            </div>
          ) : (
            <>
              <h1 className="sr-only">Tạo công thức pha chế</h1>
              <div className="order-last min-w-0 basis-full md:order-none md:flex-1 md:basis-auto">{workspaceTabs}</div>
            </>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {workspaceStatus}
            {publicPath && (
              <a href={publicPath} target="_blank" rel="noopener noreferrer" className={outlineButton} title="Xem như khách hàng">
                <ExternalLink className="h-4 w-4" />
                <span className="hidden lg:inline">Xem như khách</span>
              </a>
            )}
            {existing?.status === "PUBLISHED" && canPublish && (
              <button type="button" onClick={() => runAction("unpublish", existing)} disabled={actionBusy} title="Ngừng công khai" className={outlineButton}>
                <EyeOff className="h-4 w-4" />
                <span className="hidden lg:inline">Ngừng công khai</span>
              </button>
            )}
            {existing?.status === "DRAFT" && canPublish && (
              <button type="button" onClick={publish} disabled={publishing || saving} title="Công khai cho khách" className={outlineButton}>
                <Globe className="h-4 w-4" />
                <span className="hidden sm:inline">{publishing ? "Đang công khai..." : "Công khai cho khách"}</span>
              </button>
            )}
            {editable && (
              <button
                type="button"
                onClick={save}
                disabled={saving || publishing || !isDirty}
                title={isDirty ? undefined : "Chưa có thay đổi để lưu"}
                className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-50">
                <Save className="h-4 w-4" />
                {saving ? "Đang lưu..." : isEdit ? "Lưu" : "Tạo công thức"}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="grid items-start gap-4 p-3 md:p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          {!editable && (
            <p className="rounded-xl border bg-white px-4 py-3 text-sm text-gray-600">Bạn đang xem. Tài khoản này chưa có quyền sửa công thức.</p>
          )}

          <Section title="Thông tin" className={onlyOnTab("info")}>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-6">
              <Field label="Tên công thức *" className="sm:col-span-4">
                <input
                  ref={nameInputRef}
                  disabled={!editable}
                  value={form.name}
                  onChange={(e) => setField("name", e.target.value)}
                  onBlur={() => validateField("name")}
                  aria-invalid={errors.name ? true : undefined}
                  className={`${lineClass} ${errors.name ? "border-red-500" : ""}`}
                />
                <FieldError message={errors.name} />
              </Field>
              <Field label="Mã công thức" className="sm:col-span-2">
                <input
                  disabled={!editable || isEdit}
                  value={form.code || ""}
                  onChange={(e) => setField("code", e.target.value)}
                  placeholder="Tự tạo nếu để trống"
                  className={lineClass}
                />
              </Field>
              <div className="sm:col-span-3">
                <span className={labelClass}>Loại</span>
                <SearchableSelect
                  variant="form"
                  disabled={!editable}
                  options={TYPE_OPTIONS}
                  value={form.type}
                  onChange={(value) => setField("type", value as RecipeType)}
                />
              </div>
              <div className="sm:col-span-3">
                <span className={labelClass}>Nhóm</span>
                <SearchableSelect
                  variant="form"
                  clearable
                  disabled={!editable}
                  value={form.categoryId ? String(form.categoryId) : ""}
                  onChange={(value) => setField("categoryId", value ? Number(value) : null)}
                  placeholder="Chưa phân nhóm"
                  searchPlaceholder="Tìm nhóm..."
                  options={categories.filter((c) => !c.type || c.type === form.type).map((c) => ({ value: String(c.id), label: c.name }))}
                  footer={
                    editable ? (
                      <button
                        type="button"
                        onClick={createCategoryQuickly}
                        disabled={createCategory.isPending}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-brand hover:bg-brand-soft disabled:opacity-50">
                        <Plus className="h-4 w-4" />
                        Tạo nhóm mới
                      </button>
                    ) : undefined
                  }
                />
              </div>
              <div className="sm:col-span-3">
                <span className={labelClass}>Định lượng một đơn vị thành phẩm *</span>
                <div className="grid grid-cols-[minmax(0,1fr)_92px_auto_minmax(0,1fr)] items-center gap-2">
                  <div onBlur={() => validateField("quantity")}>
                    <NumericInput
                      value={form.quantity ?? NaN}
                      onValueChange={(value) => setField("quantity", value)}
                      onClear={() => setField("quantity", null)}
                      disabled={!editable}
                      className={`${lineClass} text-right tabular-nums ${errors.quantity ? "border-red-500" : ""}`}
                    />
                  </div>
                  <SearchableSelect
                    variant="form"
                    disabled={!editable}
                    options={QUANTITY_UNIT_OPTIONS}
                    value={form.quantityUnit || "ml"}
                    onChange={(value) => setField("quantityUnit", value as "ml" | "gram")}
                  />
                  <span className="text-sm text-gray-500">mỗi</span>
                  <SearchableSelect
                    variant="form"
                    disabled={!editable}
                    error={errors.unit}
                    placeholder="ly, can..."
                    options={recipeUnits.map((unit) => ({ value: unit, label: unit }))}
                    value={form.unit || ""}
                    onChange={(value) => {
                      setField("unit", value);
                      setErrors((current) => ({ ...current, unit: undefined }));
                    }}
                    footer={
                      <button
                        type="button"
                        onClick={createRecipeUnit}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-brand hover:bg-brand-soft">
                        <Plus className="h-4 w-4" />
                        Thêm đơn vị
                      </button>
                    }
                  />
                </div>
                <FieldError message={errors.quantity} />
              </div>
              <Field label="Bảo quản" className="sm:col-span-3">
                <input
                  disabled={!editable}
                  value={form.storage || ""}
                  onChange={(e) => setField("storage", e.target.value)}
                  placeholder="Ví dụ: Bảo quản lạnh 2–8°C"
                  className={lineClass}
                />
              </Field>
              <Field label="Mô tả" className="sm:col-span-6">
                <textarea
                  disabled={!editable}
                  rows={2}
                  value={form.description || ""}
                  onChange={(e) => setField("description", e.target.value)}
                  placeholder="Khách hàng thấy đoạn này ngay dưới tên món"
                  className={inputClass}
                />
              </Field>
            </div>
          </Section>

          <Section
            title={`Nguyên liệu (${ingredients.length})`}
            className={onlyOnTab("recipe")}
            action={
              editable && (
                <button type="button" onClick={addIngredient} className={outlineButton}>
                  <Plus className="h-4 w-4" />
                  Thêm nguyên liệu
                </button>
              )
            }>
            <RecipeIngredientsEditor
              rows={ingredients}
              errors={errors.ingredients}
              editable={editable}
              showCost={canViewCost}
              recipeId={recipeId}
              onUpdate={updateIngredient}
              onRemove={removeIngredient}
              onMove={moveIngredient}
              onBlurRow={validateIngredientRow}
            />
          </Section>

          <Section
            title={`Quy trình (${steps.length} bước)`}
            className={onlyOnTab("recipe")}
            action={
              editable && (
                <button type="button" onClick={addStep} className={outlineButton}>
                  <Plus className="h-4 w-4" />
                  Thêm bước
                </button>
              )
            }>
            {steps.length === 0 && <p className="py-10 text-center text-sm text-gray-400">Chưa có quy trình.</p>}
            <ol className="space-y-4">
              {steps.map((step, index) => (
                <li key={`${step.id || "new"}-${index}`} className="flex gap-3">
                  <span className="mt-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand">{index + 1}</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <input
                      disabled={!editable}
                      value={step.title || ""}
                      onChange={(e) => updateStep(index, { title: e.target.value })}
                      aria-label={`Tên bước ${index + 1}`}
                      placeholder={`Bước ${index + 1}`}
                      className={`${lineClass} font-medium`}
                    />
                    <textarea
                      disabled={!editable}
                      rows={2}
                      value={step.content}
                      onChange={(e) => updateStep(index, { content: e.target.value })}
                      aria-label={`Cách làm bước ${index + 1}`}
                      placeholder="Mô tả thao tác"
                      className={inputClass}
                    />
                  </div>
                  {editable && (
                    <button
                      type="button"
                      onClick={() =>
                        setField(
                          "steps",
                          steps.filter((_, i) => i !== index),
                        )
                      }
                      aria-label={`Xóa bước ${index + 1}`}
                      title="Xóa bước"
                      className="flex h-[42px] w-9 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </Section>
        </div>

        <div className="min-w-0 space-y-4">
          <Section title="Ảnh và video" className={onlyOnTab("info")}>
            <div className="space-y-5">
              <RecipeImages
                images={(form.media || []).filter((file) => file.mediaType === "IMAGE")}
                editable={editable}
                uploading={uploadingMedia.IMAGE}
                onUpload={(files) => uploadMedia(files, "IMAGE")}
                onChange={(images) => setField("media", [...images, ...(form.media || []).filter((file) => file.mediaType !== "IMAGE")])}
              />
              <VideoUploadGroup
                files={form.media || []}
                editable={editable}
                uploading={uploadingMedia.VIDEO}
                onUpload={(files) => uploadMedia(files, "VIDEO")}
                onRemove={removeMedia}
              />
            </div>
          </Section>
          {isEdit && recipeId && (
            <div className={onlyOnTab("comment")}>
              <RecipeComments recipeId={recipeId} />
            </div>
          )}
        </div>
      </main>

      {isEdit && (
        <nav
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
          role="tablist"
          aria-label="Nội dung công thức">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 px-1 py-2 text-xs ${activeTab === tab.key ? "text-brand" : "text-gray-500"}`}>
                <Icon className="h-5 w-5" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

function Section({
  title,
  action,
  className = "",
  children,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`rounded-xl border bg-white ${className}`}>
      <header className="flex min-h-[54px] items-center justify-between gap-3 border-b px-4 py-2">
        <h2 className="flex items-center gap-2 font-semibold text-gray-900">
          <span className="h-4 w-1 rounded bg-brand" aria-hidden="true" />
          {title}
        </h2>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-xs font-medium text-red-600">
      {message}
    </p>
  );
}

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={className}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

function VideoUploadGroup({
  files,
  editable,
  uploading,
  onUpload,
  onRemove,
}: {
  files: RecipeMediaPayload[];
  editable: boolean;
  uploading: boolean;
  onUpload: (files: File[]) => void;
  onRemove: (index: number) => void;
}) {
  const items = files.map((file, index) => ({ file, index })).filter(({ file }) => file.mediaType === "VIDEO");
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-gray-700">Video ({items.length})</h3>
      {items.map(({ file, index }) => (
        <div key={`${file.fileUrl}-${index}`} className="relative mb-2 overflow-hidden rounded-lg border bg-gray-50">
          <video src={file.fileUrl} controls preload="metadata" className="aspect-video w-full bg-black object-contain" />
          {editable && (
            <button
              type="button"
              onClick={() => onRemove(index)}
              aria-label={`Xóa ${file.fileName || "video"}`}
              title="Xóa video"
              className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full border bg-white text-red-600 hover:bg-red-50">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      ))}
      {editable ? (
        <label
          className={`flex items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-4 text-sm font-medium text-gray-600 focus-within:ring-2 focus-within:ring-brand ${uploading ? "opacity-60" : "cursor-pointer hover:border-brand hover:text-brand"}`}>
          <Upload className="h-4 w-4" />
          {uploading ? "Đang tải lên..." : "Thêm video"}
          <input
            type="file"
            multiple
            accept={VIDEO_ALLOWED_MIMES.join(",")}
            disabled={uploading}
            onChange={(event) => {
              onUpload(Array.from(event.target.files || []));
              event.target.value = "";
            }}
            className="sr-only"
          />
        </label>
      ) : (
        items.length === 0 && <p className="text-sm text-gray-400">Chưa có video.</p>
      )}
    </div>
  );
}
