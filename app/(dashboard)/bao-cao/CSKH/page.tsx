import { redirect } from "next/navigation";

/** Nhóm CSKH hiện có 1 loại báo cáo. */
export default function CskhReportIndex() {
  redirect("/bao-cao/CSKH/nhac-khach-dat-hang");
}
