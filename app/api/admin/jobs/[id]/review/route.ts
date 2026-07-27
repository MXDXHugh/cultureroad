import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const targetStatus = {
  approve: "published",
  changes_requested: "changes_requested",
  reject: "rejected",
  suspend: "suspended",
} as const;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "admin_review", 120, 60);
    const admin = await requireApiUser(["admin"]);
    const form = await request.formData();
    const action = formString(form, "action") as keyof typeof targetStatus;
    const reason = formString(form, "reason").trim();
    if (!targetStatus[action] || reason.length < 5) throw new Error("invalid_decision");
    const db = await ensureDatabase();
    const job = await db
      .prepare(
        `SELECT j.status, j.organization_id AS organizationId, j.created_by_user_id AS createdByUserId,
         j.salary_min AS salaryMin, j.salary_max AS salaryMax, j.currency, j.pay_period AS payPeriod,
         j.application_deadline AS deadline, o.verification_status AS organizationVerification
         FROM jobs j JOIN organizations o ON o.id = j.organization_id
         WHERE j.id = ? LIMIT 1`,
      )
      .bind(id)
      .first<{
        status: string; organizationId: string; createdByUserId: string; salaryMin: number | null;
        salaryMax: number | null; currency: string | null; payPeriod: string | null;
        deadline: string; organizationVerification: string;
      }>();
    if (!job || !["submitted", "under_review"].includes(job.status)) throw new Error("not_reviewable");
    if (
      action === "approve" &&
      (job.organizationVerification !== "verified" ||
        job.salaryMin === null ||
        job.salaryMax === null ||
        !job.currency ||
        !job.payPeriod ||
        new Date(job.deadline).getTime() <= Date.now())
    ) {
      throw new Error("publishing_constraints");
    }
    const moderation = await db
      .prepare(
        `SELECT id FROM moderation_cases WHERE target_type = 'job' AND target_id = ?
         AND status IN ('open','in_review') ORDER BY datetime(created_at) DESC LIMIT 1`,
      )
      .bind(id)
      .first<{ id: string }>();
    const next = targetStatus[action];
    const publishedAt = action === "approve" ? new Date().toISOString() : null;
    const statements = [
      db
        .prepare(
          `UPDATE jobs SET status = ?, published_at = COALESCE(?, published_at),
           updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(next, publishedAt, id),
      db
        .prepare(
          `INSERT INTO job_status_events
           (id, job_id, from_status, to_status, actor_user_id, reason)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(crypto.randomUUID(), id, job.status, next, admin.id, reason),
      db
        .prepare(
          `INSERT INTO notifications
           (id, user_id, type, title, body, action_url, idempotency_key)
           VALUES (?, ?, 'job_review', ?, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          job.createdByUserId,
          `职位审核结果：${next}`,
          reason,
          `/dashboard/recruiter/jobs/${id}/preview`,
          `job-review:${id}:${action}:${Date.now()}`,
        ),
    ];
    if (moderation) {
      statements.push(
        db
          .prepare(
            `UPDATE moderation_cases SET status = ?, resolution_reason = ?,
             resolved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          )
          .bind(action === "approve" ? "approved" : next, reason, moderation.id),
        db
          .prepare(
            `INSERT INTO moderation_events
             (id, case_id, actor_user_id, action, reason)
             VALUES (?, ?, ?, ?, ?)`,
          )
          .bind(crypto.randomUUID(), moderation.id, admin.id, action, reason),
      );
    }
    await db.batch(statements);
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: `job.review_${action}`,
      targetType: "job",
      targetId: id,
      organizationId: job.organizationId,
      metadata: { fromStatus: job.status, toStatus: next },
    });
    return redirectResponse(request, "/dashboard/admin#jobs");
  } catch (error) {
    return redirectError(
      request,
      "/dashboard/admin",
      error instanceof Error && error.message === "publishing_constraints"
        ? "发布约束不满足：请检查组织验证、薪酬与截止日期。"
        : "职位审核决定暂时无法保存。",
    );
  }
}
