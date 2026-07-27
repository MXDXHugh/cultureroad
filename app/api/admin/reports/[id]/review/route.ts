import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    const admin = await requireApiUser(["admin"]);
    const form = await request.formData();
    const action = formString(form, "action");
    const reason = formString(form, "reason").trim();
    if (!["resolve", "dismiss"].includes(action) || reason.length < 5) throw new Error("invalid");
    const db = await ensureDatabase();
    await db
      .prepare(
        `UPDATE reports SET status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND status IN ('open','reviewing','appealed')`,
      )
      .bind(action === "resolve" ? "resolved" : "dismissed", id)
      .run();
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: `report.${action}`,
      targetType: "report",
      targetId: id,
      metadata: { reason },
    });
    return redirectResponse(request, "/dashboard/admin#reports");
  } catch {
    return redirectError(request, "/dashboard/admin", "举报处理结果暂时无法保存。");
  }
}
