import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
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
    await db.prepare(
      `INSERT INTO organization_invites
       (id, organization_id, email, role, token_hash, invited_by_user_id, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(inviteId, id, parsed.data.email, parsed.data.role, await sha256(token), user.id, new Date(Date.now() + 7 * 86_400_000).toISOString()).run();
    await writeAuditLog({ request, actorUserId: user.id, action: "organization.invite_created", targetType: "organization_invite", targetId: inviteId, organizationId: id, metadata: { role: parsed.data.role } });
    return redirectResponse(request, "/dashboard/recruiter/team?invited=1");
  } catch {
    return redirectError(request, "/dashboard/recruiter/team", "团队邀请暂时无法创建。");
  }
}
