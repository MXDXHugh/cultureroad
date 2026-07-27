import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const schema = z.object({
  organizationId: z.string().min(1),
  requestedRole: z.enum(["recruiter", "viewer"]),
  message: z.string().trim().min(10).max(1000),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "organization_join_request", 10, 60);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const operation = formString(form, "operation") || "create";
    const db = await ensureDatabase();
    if (operation === "withdraw") {
      const requestId = formString(form, "requestId");
      await db
        .prepare(
          `UPDATE organization_join_requests SET status = 'withdrawn',
           updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND requester_user_id = ? AND status = 'pending'`,
        )
        .bind(requestId, user.id)
        .run();
      await writeAuditLog({
        request,
        actorUserId: user.id,
        action: "organization.join_request_withdrawn",
        targetType: "organization_join_request",
        targetId: requestId,
      });
      return redirectResponse(request, "/dashboard/recruiter/organization?join=withdrawn");
    }
    const parsed = schema.safeParse({
      organizationId: formString(form, "organizationId"),
      requestedRole: formString(form, "requestedRole"),
      message: formString(form, "message"),
    });
    if (!parsed.success) throw new Error("invalid");
    const organization = await db
      .prepare(
        `SELECT o.id FROM organizations o
         WHERE o.id = ? AND o.deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM organization_members m
             WHERE m.organization_id = o.id AND m.user_id = ?
           ) LIMIT 1`,
      )
      .bind(parsed.data.organizationId, user.id)
      .first();
    if (!organization) throw new Error("not_available");
    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO organization_join_requests
         (id, organization_id, requester_user_id, requested_role, message)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        parsed.data.organizationId,
        user.id,
        parsed.data.requestedRole,
        parsed.data.message,
      )
      .run();
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "organization.join_requested",
      targetType: "organization_join_request",
      targetId: id,
      organizationId: parsed.data.organizationId,
      metadata: { requestedRole: parsed.data.requestedRole },
    });
    return redirectResponse(request, "/dashboard/recruiter/organization?join=requested");
  } catch {
    return redirectError(request, "/dashboard/recruiter/organization", "加入组织申请暂时无法保存。");
  }
}
