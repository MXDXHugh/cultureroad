import {
  canTransitionOrganizationVerification,
  type OrganizationVerificationStatus,
} from "@/domain/organizations";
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
    if (!["suspend", "restore"].includes(action) || reason.length < 5) throw new Error("invalid");
    const db = await ensureDatabase();
    const organization = await db
      .prepare(
        `SELECT verification_status AS verificationStatus
         FROM organizations WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      )
      .bind(id)
      .first<{ verificationStatus: OrganizationVerificationStatus }>();
    if (!organization) throw new Error("not_found");
    const target: OrganizationVerificationStatus =
      action === "suspend" ? "suspended" : "verified";
    if (!canTransitionOrganizationVerification(organization.verificationStatus, target)) {
      throw new Error("illegal_transition");
    }
    let moderation = await db
      .prepare(
        `SELECT id FROM moderation_cases WHERE target_type = 'organization'
         AND target_id = ? ORDER BY datetime(created_at) DESC LIMIT 1`,
      )
      .bind(id)
      .first<{ id: string }>();
    if (!moderation) {
      moderation = { id: crypto.randomUUID() };
      await db
        .prepare(
          `INSERT INTO moderation_cases
           (id, target_type, target_id, status, risk_flags_json, opened_by_user_id)
           VALUES (?, 'organization', ?, 'open', '[]', ?)`,
        )
        .bind(moderation.id, id, admin.id)
        .run();
    }
    const owners = await db
      .prepare(
        `SELECT user_id AS userId FROM organization_members
         WHERE organization_id = ? AND role IN ('owner','admin') AND accepted_at IS NOT NULL`,
      )
      .bind(id)
      .all<{ userId: string }>();
    const statements = [
      db
        .prepare(
          `UPDATE organizations SET verification_status = ?,
           verified_at = CASE WHEN ? = 'verified' THEN CURRENT_TIMESTAMP ELSE verified_at END,
           updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(target, target, id),
      db
        .prepare(
          `UPDATE moderation_cases SET status = ?, resolution_reason = ?,
           resolved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(action === "suspend" ? "suspended" : "approved", reason, moderation.id),
      db
        .prepare(
          `INSERT INTO moderation_events (id, case_id, actor_user_id, action, reason)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(crypto.randomUUID(), moderation.id, admin.id, action, reason),
    ];
    await db.batch(statements);
    const actionPath = "/dashboard/recruiter/organization";
    const actionUrl = new URL(actionPath, request.url).toString();
    const subject = action === "suspend" ? "组织验证已暂停" : "组织验证已恢复";
    for (const owner of owners.results) {
      await notifyUser({
        userId: owner.userId,
        type: "organization_moderation",
        subject,
        text: `${reason}\n${actionUrl}`,
        html: emailLayout(subject, reason, actionUrl),
        actionUrl: actionPath,
        idempotencyKey: `organization-moderation:${moderation.id}:${action}:${owner.userId}`,
      });
    }
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: `organization.${action}`,
      targetType: "organization",
      targetId: id,
      organizationId: id,
      metadata: { fromStatus: organization.verificationStatus, toStatus: target },
    });
    return redirectResponse(request, `/dashboard/admin?q=${encodeURIComponent(id)}#search`);
  } catch {
    return redirectError(request, "/dashboard/admin#search", "组织暂停或恢复操作失败。");
  }
}
