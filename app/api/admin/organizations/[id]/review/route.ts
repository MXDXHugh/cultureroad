import {
  canTransitionOrganizationVerification,
  type OrganizationVerificationStatus,
} from "@/domain/organizations";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { emailLayout, notifyUser } from "@/lib/email";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const actions = {
  approve: { orgStatus: "verified", requestStatus: "approved", caseStatus: "approved" },
  needs_information: { orgStatus: "needs_information", requestStatus: "needs_information", caseStatus: "changes_requested" },
  reject: { orgStatus: "rejected", requestStatus: "rejected", caseStatus: "rejected" },
  suspend: { orgStatus: "suspended", requestStatus: "rejected", caseStatus: "suspended" },
} as const;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "admin_review", 120, 60);
    const admin = await requireApiUser(["admin"]);
    const form = await request.formData();
    const action = formString(form, "action") as keyof typeof actions;
    const reason = formString(form, "reason").trim();
    if (!actions[action] || reason.length < 5) throw new Error("invalid_decision");
    const db = await ensureDatabase();
    const verification = await db
      .prepare(
        `SELECT r.id, r.submitted_by_user_id AS submittedByUserId,
         o.verification_status AS organizationStatus
         FROM organization_verification_requests r
         JOIN organizations o ON o.id = r.organization_id
         WHERE organization_id = ? AND status = 'pending' ORDER BY datetime(submitted_at) DESC LIMIT 1`,
      )
      .bind(id)
      .first<{
        id: string;
        submittedByUserId: string;
        organizationStatus: OrganizationVerificationStatus;
      }>();
    if (!verification) throw new Error("no_pending_request");
    const moderation = await db
      .prepare(
        `SELECT id FROM moderation_cases WHERE target_type = 'organization' AND target_id = ?
         AND status IN ('open','in_review') ORDER BY datetime(created_at) DESC LIMIT 1`,
      )
      .bind(id)
      .first<{ id: string }>();
    const target = actions[action];
    if (!canTransitionOrganizationVerification(verification.organizationStatus, target.orgStatus)) {
      throw new Error("illegal_transition");
    }
    const statements = [
      db
        .prepare(
          `UPDATE organizations SET verification_status = ?,
           verified_at = CASE WHEN ? = 'verified' THEN CURRENT_TIMESTAMP ELSE verified_at END,
           updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(target.orgStatus, target.orgStatus, id),
      db
        .prepare(
          `UPDATE organization_verification_requests SET status = ?, reviewer_reason = ?,
           reviewed_by_user_id = ?, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
        )
        .bind(target.requestStatus, reason, admin.id, verification.id),
    ];
    if (moderation) {
      statements.push(
        db
          .prepare(
            `UPDATE moderation_cases SET status = ?, resolution_reason = ?,
             resolved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          )
          .bind(target.caseStatus, reason, moderation.id),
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
    const actionPath = "/dashboard/recruiter/organization";
    const actionUrl = new URL(actionPath, request.url).toString();
    const subject = `组织验证结果：${target.orgStatus}`;
    await notifyUser({
      userId: verification.submittedByUserId,
      type: "organization_verification",
      subject,
      text: `${reason}\n${actionUrl}`,
      html: emailLayout(subject, reason, actionUrl),
      actionUrl: actionPath,
      idempotencyKey: `org-review:${verification.id}:${action}`,
    });
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: `organization.review_${action}`,
      targetType: "organization",
      targetId: id,
      organizationId: id,
    });
    return redirectResponse(request, "/dashboard/admin#organizations");
  } catch {
    return redirectError(request, "/dashboard/admin", "组织审核决定暂时无法保存。");
  }
}
