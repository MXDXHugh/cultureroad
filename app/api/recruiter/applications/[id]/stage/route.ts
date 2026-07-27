import { applicationStageSchema } from "@/domain/applications";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { emailLayout, notifyUser } from "@/lib/email";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "application_stage", 60, 60);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const parsed = applicationStageSchema.safeParse({
      applicationId: id,
      stage: formString(form, "stage"),
      reason: formString(form, "reason"),
    });
    if (!parsed.success) throw new Error("invalid_input");
    if (["offer", "hired", "rejected"].includes(parsed.data.stage) && formString(form, "confirm") !== "on") {
      throw new Error("confirmation_required");
    }
    const db = await ensureDatabase();
    const application = await db
      .prepare(
        `SELECT a.stage, a.seeker_user_id AS seekerUserId, j.organization_id AS organizationId,
         j.title AS jobTitle FROM applications a JOIN jobs j ON j.id = a.job_id
         WHERE a.id = ? AND a.status = 'submitted' LIMIT 1`,
      )
      .bind(id)
      .first<{ stage: string; seekerUserId: string; organizationId: string; jobTitle: string }>();
    if (!application) throw new Error("not_found");
    await requireOrganizationRole(user.id, application.organizationId, ["owner", "admin", "recruiter"]);
    const eventId = crypto.randomUUID();
    await db.batch([
      db
        .prepare("UPDATE applications SET stage = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .bind(parsed.data.stage, id),
      db
        .prepare(
          `INSERT INTO application_events
           (id, application_id, event_type, from_value, to_value, actor_user_id,
            visible_to_seeker, metadata_json)
           VALUES (?, ?, 'stage_changed', ?, ?, ?, 1, ?)`,
        )
        .bind(eventId, id, application.stage, parsed.data.stage, user.id, JSON.stringify({ reason: parsed.data.reason })),
    ]);
    const actionPath = `/dashboard/seeker/applications/${id}`;
    const actionUrl = new URL(actionPath, request.url).toString();
    const subject = `申请状态更新：${application.jobTitle}`;
    await notifyUser({
      userId: application.seekerUserId,
      type: "application_status",
      subject,
      text: `${parsed.data.reason}\n${actionUrl}`,
      html: emailLayout(subject, parsed.data.reason, actionUrl),
      actionUrl: actionPath,
      idempotencyKey: `application-stage:${eventId}`,
      preference: "application_updates",
    });
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "application.stage_changed",
      targetType: "application",
      targetId: id,
      organizationId: application.organizationId,
      metadata: { fromStage: application.stage, toStage: parsed.data.stage },
    });
    return redirectResponse(request, `/dashboard/recruiter/applications?application=${id}`);
  } catch (error) {
    return redirectError(
      request,
      `/dashboard/recruiter/applications?application=${id}`,
      error instanceof Error && error.message === "confirmation_required"
        ? "重要阶段变更需要勾选确认。"
        : "申请阶段暂时无法更新。",
    );
  }
}
