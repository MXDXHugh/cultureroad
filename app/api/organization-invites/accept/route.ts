import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, sha256 } from "@/lib/security";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const token = formString(form, "token");
    if (!token) throw new Error("invalid");
    const db = await ensureDatabase();
    const invite = await db
      .prepare(
        `SELECT id, organization_id AS organizationId, email, role
         FROM organization_invites
         WHERE token_hash = ? AND accepted_at IS NULL
           AND datetime(expires_at) > datetime('now') LIMIT 1`,
      )
      .bind(await sha256(token))
      .first<{ id: string; organizationId: string; email: string; role: string }>();
    if (!invite || invite.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new Error("forbidden");
    }
    await db.batch([
      db
        .prepare(
          `INSERT INTO organization_members
           (id, organization_id, user_id, role, accepted_at)
           VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
           ON CONFLICT(organization_id, user_id) DO UPDATE SET
             role = excluded.role, accepted_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP`,
        )
        .bind(crypto.randomUUID(), invite.organizationId, user.id, invite.role),
      db
        .prepare(
          `UPDATE organization_invites SET accepted_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP WHERE id = ? AND accepted_at IS NULL`,
        )
        .bind(invite.id),
      db
        .prepare(
          `INSERT INTO organization_member_events
           (id, organization_id, member_user_id, actor_user_id, event_type, to_role,
            reason, metadata_json)
           VALUES (?, ?, ?, ?, 'invite_accepted', ?, 'invite_accepted', ?)`,
        )
        .bind(
          crypto.randomUUID(),
          invite.organizationId,
          user.id,
          user.id,
          invite.role,
          JSON.stringify({ inviteId: invite.id }),
        ),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "organization.invite_accepted",
      targetType: "organization_invite",
      targetId: invite.id,
      organizationId: invite.organizationId,
      metadata: { role: invite.role },
    });
    return redirectResponse(
      request,
      `/dashboard/recruiter/team?organization=${invite.organizationId}&accepted=1`,
    );
  } catch {
    return redirectError(request, "/dashboard/recruiter/team", "邀请无法接受，请检查登录邮箱或邀请有效期。");
  }
}
