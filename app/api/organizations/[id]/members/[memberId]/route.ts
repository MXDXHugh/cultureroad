import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

const roleSchema = z.enum(["admin", "recruiter", "viewer"]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; memberId: string }> },
) {
  const { id: organizationId, memberId } = await context.params;
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["recruiter"]);
    const actorMembership = await requireOrganizationRole(user.id, organizationId, ["owner"]);
    const form = await request.formData();
    const operation = formString(form, "operation");
    const reason = formString(form, "reason").trim();
    if (!["role", "remove", "transfer"].includes(operation) || reason.length < 5) {
      throw new Error("invalid");
    }
    if (["remove", "transfer"].includes(operation) && formString(form, "confirm") !== "on") {
      throw new Error("confirmation_required");
    }
    const db = await ensureDatabase();
    const member = await db
      .prepare(
        `SELECT id, user_id AS userId, role FROM organization_members
         WHERE id = ? AND organization_id = ? AND accepted_at IS NOT NULL LIMIT 1`,
      )
      .bind(memberId, organizationId)
      .first<{ id: string; userId: string; role: string }>();
    if (!member) throw new Error("not_found");
    if (operation !== "transfer" && member.role === "owner") throw new Error("owner_protected");
    if (operation === "remove" && member.userId === user.id) throw new Error("self_remove");

    if (operation === "role") {
      const role = roleSchema.parse(formString(form, "role"));
      await db.batch([
        db
          .prepare(
            `UPDATE organization_members SET role = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND organization_id = ?`,
          )
          .bind(role, member.id, organizationId),
        db
          .prepare(
            `INSERT INTO organization_member_events
             (id, organization_id, member_user_id, actor_user_id, event_type,
              from_role, to_role, reason)
             VALUES (?, ?, ?, ?, 'role_changed', ?, ?, ?)`,
          )
          .bind(
            crypto.randomUUID(),
            organizationId,
            member.userId,
            user.id,
            member.role,
            role,
            reason,
          ),
      ]);
    }

    if (operation === "remove") {
      await db.batch([
        db
          .prepare(
            `INSERT INTO organization_member_events
             (id, organization_id, member_user_id, actor_user_id, event_type,
              from_role, reason)
             VALUES (?, ?, ?, ?, 'member_removed', ?, ?)`,
          )
          .bind(
            crypto.randomUUID(),
            organizationId,
            member.userId,
            user.id,
            member.role,
            reason,
          ),
        db
          .prepare("DELETE FROM organization_members WHERE id = ? AND organization_id = ?")
          .bind(member.id, organizationId),
      ]);
    }

    if (operation === "transfer") {
      if (member.role === "owner" || member.userId === user.id) throw new Error("invalid_target");
      await db.batch([
        db
          .prepare(
            `UPDATE organization_members SET role = 'owner', updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND organization_id = ?`,
          )
          .bind(member.id, organizationId),
        db
          .prepare(
            `UPDATE organization_members SET role = 'admin', updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND organization_id = ?`,
          )
          .bind(actorMembership.id, organizationId),
        db
          .prepare(
            `INSERT INTO organization_member_events
             (id, organization_id, member_user_id, actor_user_id, event_type,
              from_role, to_role, reason, metadata_json)
             VALUES (?, ?, ?, ?, 'ownership_transferred', ?, 'owner', ?, ?)`,
          )
          .bind(
            crypto.randomUUID(),
            organizationId,
            member.userId,
            user.id,
            member.role,
            reason,
            JSON.stringify({ previousOwnerUserId: user.id }),
          ),
      ]);
    }
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: `organization.member_${operation}`,
      targetType: "organization_member",
      targetId: member.id,
      organizationId,
      metadata: { previousRole: member.role },
    });
    return redirectResponse(
      request,
      `/dashboard/recruiter/team?organization=${organizationId}&memberUpdated=${operation}`,
    );
  } catch {
    return redirectError(
      request,
      `/dashboard/recruiter/team?organization=${organizationId}`,
      "成员变更未完成。Owner 不可被直接移除，转移所有权必须使用专用操作。",
    );
  }
}
