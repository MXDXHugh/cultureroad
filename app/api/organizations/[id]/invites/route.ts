import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  canShowLocalEmailAction,
  emailLayout,
  sendTransactionalEmail,
} from "@/lib/email";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, randomToken, sha256 } from "@/lib/security";

const schema = z.object({ email: z.string().trim().toLowerCase().email(), role: z.enum(["admin", "recruiter", "viewer"]) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["recruiter"]);
    await requireOrganizationRole(user.id, id, ["owner"]);
    const form = await request.formData();
    const parsed = schema.safeParse({ email: formString(form, "email"), role: formString(form, "role") });
    if (!parsed.success) throw new Error("invalid");
    const db = await ensureDatabase();
    const token = randomToken();
    const inviteId = crypto.randomUUID();
    await db.batch([
      db.prepare(
        `INSERT INTO organization_invites
         (id, organization_id, email, role, token_hash, invited_by_user_id, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(inviteId, id, parsed.data.email, parsed.data.role, await sha256(token), user.id, new Date(Date.now() + 7 * 86_400_000).toISOString()),
      db.prepare(
        `INSERT INTO organization_member_events
         (id, organization_id, actor_user_id, event_type, to_role, reason, metadata_json)
         VALUES (?, ?, ?, 'invite_created', ?, 'member_invited', ?)`,
      ).bind(crypto.randomUUID(), id, user.id, parsed.data.role, JSON.stringify({ inviteId })),
    ]);
    const actionUrl = new URL(
      `/organization-invites/accept?token=${encodeURIComponent(token)}`,
      request.url,
    ).toString();
    await sendTransactionalEmail({
      type: "organization_invite",
      to: parsed.data.email,
      subject: "艺途组织团队邀请",
      text: `你被邀请加入招聘团队。邀请 7 天内有效：${actionUrl}`,
      html: emailLayout(
        "接受组织团队邀请",
        `你被邀请以 ${parsed.data.role} 角色加入组织招聘团队。`,
        actionUrl,
      ),
      actionUrl,
      idempotencyKey: `organization-invite:${inviteId}`,
    });
    await writeAuditLog({ request, actorUserId: user.id, action: "organization.invite_created", targetType: "organization_invite", targetId: inviteId, organizationId: id, metadata: { role: parsed.data.role } });
    const returnUrl = new URL("/dashboard/recruiter/team", request.url);
    returnUrl.searchParams.set("invited", "1");
    if (canShowLocalEmailAction()) returnUrl.searchParams.set("inviteAction", actionUrl);
    return redirectResponse(request, `${returnUrl.pathname}${returnUrl.search}`);
  } catch {
    return redirectError(request, "/dashboard/recruiter/team", "团队邀请暂时无法创建。");
  }
}
