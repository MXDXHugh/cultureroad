import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiUser(["admin"]);
    const form = await request.formData();
    const table = formString(form, "table");
    const id = formString(form, "id");
    const isActive = formString(form, "isActive") === "1" ? 1 : 0;
    if (!["disciplines", "job_functions"].includes(table) || !id) throw new Error("invalid");
    const db = await ensureDatabase();
    const statement =
      table === "disciplines"
        ? db.prepare("UPDATE disciplines SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        : db.prepare("UPDATE job_functions SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
    await statement.bind(isActive, id).run();
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: "taxonomy.status_changed",
      targetType: table,
      targetId: id,
      metadata: { isActive: Boolean(isActive) },
    });
    return redirectResponse(request, "/dashboard/admin#taxonomy");
  } catch {
    return redirectError(request, "/dashboard/admin", "分类状态暂时无法更新。");
  }
}
