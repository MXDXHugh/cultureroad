import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; requestId: string }> },
) {
  const { id: organizationId, requestId } = await context.params;
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["recruiter"]);
    await requireOrganizationRole(user.id, organizationId, ["owner"]);
    const form = await request.formData();
    const action = formString(form, "action");
    const reason = formString(form, "reason").trim();
    if (!["approve", "reject"].includes(action) || reason.length < 5) {
      throw new Error("invalid");
    }
    const db = await ensureDatabase();
    const joinRequest = await db
      .prepare(
        `SELECT id, requester_user_id AS requesterUserId, requested_role AS requestedRole
         FROM organization_join_requests
         WHERE id = ? AND organization_id = ? AND status = 'pending' LIMIT 1`,
      )
      .bind(requestId, organizationId)
      .first<{ id: string; requesterUserId: string; requestedRole: string }>();
    if (!joinRequest) throw new Error("not_found");
    const statements = [
      db
        .prepare(
          `UPDATE organization_join_requests SET status = ?, reviewed_by_user_id = ?,
           review_reason = ?, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND status = 'pending'`,
        )
        .bind(action === "approve" ? "approved" : "rejected", user.id, reason, requestId),
      db
        .prepare(
          `INSERT INTO notifications
           (id, user_id, type, title, body, action_url, idempotency_key)
           VALUES (?, ?, 'organization_join_request', ?, ?, '/dashboard/recruiter/team', ?)`,
        )
        .bind(
          crypto.randomUUID(),
          joinRequest.requesterUserId,
          action === "approve" ? "加入组织申请已批准" : "加入组织申请未通过",
          reason,
          `organization-join-review:${requestId}`,
        ),
    ];
    if (action === "approve") {
      statements.push(
        db
          .prepare(
            `INSERT INTO organization_members
             (id, organization_id, user_id, role, accepted_at)
             VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
             ON CONFLICT(organization_id, user_id) DO NOTHING`,
          )
          .bind(
            crypto.randomUUID(),
            organizationId,
            joinRequest.requesterUserId,
            joinRequest.requestedRole,
          ),
        db
          .prepare(
            `INSERT INTO organization_member_events
             (id, organization_id, member_user_id, actor_user_id, event_type, to_role,
              reason, metadata_json)
             VALUES (?, ?, ?, ?, 'join_approved', ?, ?, ?)`,
          )
          .bind(
            crypto.randomUUID(),
            organizationId,
            joinRequest.requesterUserId,
            user.id,
            joinRequest.requestedRole,
            reason,
            JSON.stringify({ joinRequestId: requestId }),
          ),
      );
    }
    await db.batch(statements);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: `organization.join_request_${action}`,
      targetType: "organization_join_request",
      targetId: requestId,
      organizationId,
      metadata: { requestedRole: joinRequest.requestedRole },
    });
    return redirectResponse(
      request,
      `/dashboard/recruiter/team?organization=${organizationId}&joinReviewed=${action}`,
    );
  } catch {
    return redirectError(
      request,
      `/dashboard/recruiter/team?organization=${organizationId}`,
      "加入组织申请处理失败。",
    );
  }
}
