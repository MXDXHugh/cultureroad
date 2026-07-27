import { canTransitionJob, type JobStatus } from "@/domain/jobs";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { emailLayout, notifyUser } from "@/lib/email";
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
    if (!["suspend", "restore_review"].includes(action) || reason.length < 5) {
      throw new Error("invalid");
    }
    const db = await ensureDatabase();
    const job = await db
      .prepare(
        `SELECT id, status, organization_id AS organizationId,
         created_by_user_id AS createdByUserId FROM jobs WHERE id = ? LIMIT 1`,
      )
      .bind(id)
      .first<{
        id: string;
        status: JobStatus;
        organizationId: string;
        createdByUserId: string;
      }>();
    if (!job) throw new Error("not_found");
    const target: JobStatus = action === "suspend" ? "suspended" : "under_review";
    if (!canTransitionJob(job.status, target)) throw new Error("illegal_transition");
    let moderation = await db
      .prepare(
        `SELECT id FROM moderation_cases
         WHERE target_type = 'job' AND target_id = ?
         ORDER BY datetime(created_at) DESC LIMIT 1`,
      )
      .bind(id)
      .first<{ id: string }>();
    if (!moderation) {
      moderation = { id: crypto.randomUUID() };
      await db
        .prepare(
          `INSERT INTO moderation_cases
           (id, target_type, target_id, status, risk_flags_json, opened_by_user_id)
           VALUES (?, 'job', ?, 'open', '[]', ?)`,
        )
        .bind(moderation.id, id, admin.id)
        .run();
    }
    const eventId = crypto.randomUUID();
    await db.batch([
      db
        .prepare("UPDATE jobs SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .bind(target, id),
      db
        .prepare(
          `UPDATE moderation_cases SET status = ?, resolution_reason = ?,
           resolved_at = CASE WHEN ? = 'suspended' THEN CURRENT_TIMESTAMP ELSE NULL END,
           updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(action === "suspend" ? "suspended" : "in_review", reason, target, moderation.id),
      db
        .prepare(
          `INSERT INTO moderation_events (id, case_id, actor_user_id, action, reason)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(crypto.randomUUID(), moderation.id, admin.id, action, reason),
      db
        .prepare(
          `INSERT INTO job_status_events
           (id, job_id, from_status, to_status, actor_user_id, reason)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(eventId, id, job.status, target, admin.id, reason),
    ]);
    const actionPath = `/dashboard/recruiter/jobs/${id}/preview`;
    const actionUrl = new URL(actionPath, request.url).toString();
    const subject = action === "suspend" ? "职位已暂停" : "职位进入复核";
    await notifyUser({
      userId: job.createdByUserId,
      type: "job_moderation",
      subject,
      text: `${reason}\n${actionUrl}`,
      html: emailLayout(subject, reason, actionUrl),
      actionUrl: actionPath,
      idempotencyKey: `job-moderation:${eventId}`,
    });
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: `job.${action}`,
      targetType: "job",
      targetId: id,
      organizationId: job.organizationId,
      metadata: { fromStatus: job.status, toStatus: target },
    });
    return redirectResponse(request, `/dashboard/admin?q=${encodeURIComponent(id)}#search`);
  } catch {
    return redirectError(request, "/dashboard/admin#search", "职位暂停或复核操作失败。");
  }
}
