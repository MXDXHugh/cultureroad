import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    if (formString(form, "confirm") !== "on") throw new Error("confirmation_required");
    const db = await ensureDatabase();
    const application = await db
      .prepare(
        `SELECT id, stage FROM applications
         WHERE id = ? AND seeker_user_id = ? AND status = 'submitted' LIMIT 1`,
      )
      .bind(id, user.id)
      .first<{ id: string; stage: string }>();
    if (!application || ["offer", "hired", "withdrawn"].includes(application.stage)) {
      throw new Error("withdraw_not_allowed");
    }
    await db.batch([
      db
        .prepare(
          `UPDATE applications SET status = 'withdrawn', stage = 'withdrawn',
           withdrawn_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(id),
      db
        .prepare(
          `INSERT INTO application_events
           (id, application_id, event_type, from_value, to_value, actor_user_id, visible_to_seeker)
           VALUES (?, ?, 'withdrawn', ?, 'withdrawn', ?, 1)`,
        )
        .bind(crypto.randomUUID(), id, application.stage, user.id),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "application.withdrawn",
      targetType: "application",
      targetId: id,
    });
    return redirectResponse(request, `/dashboard/seeker/applications/${id}`);
  } catch {
    return redirectError(request, `/dashboard/seeker/applications/${id}`, "当前阶段无法撤回申请。");
  }
}
