import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { emailLayout, notifyUser } from "@/lib/email";
import { redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "application_submit", 12, 60);
    const user = await requireApiUser(["seeker"]);
    const db = await ensureDatabase();
    const application = await db
      .prepare(
        `SELECT a.id, a.status, a.resume_id AS resumeId, a.job_id AS jobId,
         j.organization_id AS organizationId,
         j.status AS jobStatus, j.application_deadline AS deadline, j.title AS jobTitle
         FROM applications a JOIN jobs j ON j.id = a.job_id
         WHERE a.id = ? AND a.seeker_user_id = ? LIMIT 1`,
      )
      .bind(id, user.id)
      .first<{
        id: string;
        status: string;
        resumeId: string | null;
        jobId: string;
        organizationId: string;
        jobStatus: string;
        deadline: string;
        jobTitle: string;
      }>();
    if (!application || application.status !== "draft" || !application.resumeId) {
      throw new Error("invalid_draft");
    }
    if (application.jobStatus !== "published" || new Date(application.deadline).getTime() <= Date.now()) {
      throw new Error("job_closed");
    }
    const missingRequired = await db
      .prepare(
        `SELECT COUNT(*) AS count FROM screening_questions q
         WHERE q.job_id = ? AND q.is_required = 1 AND q.is_compliant = 1
         AND NOT EXISTS (
           SELECT 1 FROM application_answers a
           WHERE a.application_id = ? AND a.question_id = q.id AND length(trim(a.answer)) > 0
         )`,
      )
      .bind(application.jobId, id)
      .first<{ count: number }>();
    if (Number(missingRequired?.count ?? 0) > 0) throw new Error("required_answers_missing");
    const recruiters = await db
      .prepare(
        `SELECT user_id AS userId FROM organization_members
         WHERE organization_id = ? AND accepted_at IS NOT NULL
         AND role IN ('owner','admin','recruiter')`,
      )
      .bind(application.organizationId)
      .all<{ userId: string }>();
    const statements = [
      db
        .prepare(
          `UPDATE applications SET status = 'submitted', stage = 'new',
           submitted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND seeker_user_id = ?`,
        )
        .bind(id, user.id),
      db
        .prepare(
          `INSERT INTO application_events
           (id, application_id, event_type, to_value, actor_user_id, visible_to_seeker)
           VALUES (?, ?, 'submitted', 'new', ?, 1)`,
        )
        .bind(crypto.randomUUID(), id, user.id),
    ];
    await db.batch(statements);
    for (const recruiter of recruiters.results) {
      const actionPath = `/dashboard/recruiter/applications?application=${id}`;
      const actionUrl = new URL(actionPath, request.url).toString();
      const subject = `新申请：${application.jobTitle}`;
      const body = `${user.displayName} 提交了新的职位申请。`;
      await notifyUser({
        userId: recruiter.userId,
        type: "new_application",
        subject,
        text: `${body}\n${actionUrl}`,
        html: emailLayout(subject, body, actionUrl),
        actionUrl: actionPath,
        idempotencyKey: `new-application:${id}:${recruiter.userId}`,
        preference: "application_updates",
      });
    }
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "application.submitted",
      targetType: "application",
      targetId: id,
      organizationId: application.organizationId,
    });
    return redirectResponse(request, `/dashboard/seeker/applications/${id}?submitted=1`);
  } catch (error) {
    const message =
      error instanceof Error && error.message === "job_closed"
        ? "职位已停止接受申请，草稿不会被提交。"
        : error instanceof Error && error.message === "required_answers_missing"
          ? "请先回答全部必答筛选问题。"
        : "申请无法提交，请检查草稿。";
    return redirectError(request, `/dashboard/seeker/applications/${id}`, message);
  }
}
