import { canTransitionJob, evaluateJobEligibility, type JobStatus } from "@/domain/jobs";
import { isCulturalFunctionForNonCulturalOrganization } from "@/domain/catalog";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

const recruiterTransitions = new Set([
  "draft:submitted",
  "changes_requested:submitted",
  "submitted:draft",
  "published:paused",
  "published:closed",
  "paused:published",
  "paused:closed",
  "closed:archived",
  "expired:archived",
  "closed:draft",
  "expired:draft",
  "archived:draft",
  "rejected:draft",
]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const toStatus = formString(form, "toStatus") as JobStatus;
    const reason = formString(form, "reason").trim().slice(0, 1000);
    if (!reason) throw new Error("reason_required");
    const db = await ensureDatabase();
    const job = await db
      .prepare(
        `SELECT j.*, o.is_cultural_sector AS organizationIsCultural,
         o.verification_status AS organizationVerification
         FROM jobs j JOIN organizations o ON o.id = j.organization_id WHERE j.id = ? LIMIT 1`,
      )
      .bind(id)
      .first<Record<string, string | number | null> & {
        organization_id: string;
        organizationIsCultural: number;
        organizationVerification: string;
      }>();
    if (!job) throw new Error("not_found");
    await requireOrganizationRole(user.id, job.organization_id, ["owner", "admin", "recruiter"]);
    const fromStatus = String(job.status) as JobStatus;
    if (!canTransitionJob(fromStatus, toStatus) || !recruiterTransitions.has(`${fromStatus}:${toStatus}`)) {
      throw new Error("illegal_transition");
    }
    if (toStatus === "submitted") {
      if (job.organizationVerification !== "verified") throw new Error("organization_unverified");
      const eligibility = evaluateJobEligibility({
        title: String(job.title),
        summary: String(job.summary),
        responsibilities: String(job.responsibilities),
        requirements: String(job.requirements),
        salaryMin: Number(job.salary_min),
        salaryMax: Number(job.salary_max),
        organizationIsCultural: Boolean(job.organizationIsCultural),
        functionIsCultural: isCulturalFunctionForNonCulturalOrganization(
          String(job.function_id),
          `${String(job.title)}\n${String(job.summary)}\n${String(job.responsibilities)}`,
        ),
        externalApplicationUrl: String(job.external_application_url || ""),
        applicationEmail: String(job.application_email || ""),
      });
      if (!eligibility.eligibleForHumanReview) throw new Error("not_eligible");
      await db
        .prepare(
          `INSERT INTO moderation_cases
           (id, target_type, target_id, status, risk_flags_json, opened_by_user_id)
           VALUES (?, 'job', ?, 'open', ?, ?)`,
        )
        .bind(crypto.randomUUID(), id, JSON.stringify(eligibility.flags), user.id)
        .run();
    }
    await db.batch([
      db
        .prepare(
          `UPDATE jobs SET status = ?, closed_reason = CASE WHEN ? = 'closed' THEN ? ELSE closed_reason END,
           updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(toStatus, toStatus, reason, id),
      db
        .prepare(
          `INSERT INTO job_status_events
           (id, job_id, from_status, to_status, actor_user_id, reason)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(crypto.randomUUID(), id, fromStatus, toStatus, user.id, reason),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "job.status_changed",
      targetType: "job",
      targetId: id,
      organizationId: job.organization_id,
      metadata: { fromStatus, toStatus },
    });
    return redirectResponse(request, `/dashboard/recruiter/jobs/${id}/preview`);
  } catch (error) {
    const message =
      error instanceof Error && error.message === "organization_unverified"
        ? "组织尚未通过验证。"
        : "该状态转换不被允许。";
    return redirectError(request, `/dashboard/recruiter/jobs/${id}/preview`, message);
  }
}
