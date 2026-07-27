import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const appealSchema = z.object({
  targetType: z.enum(["job", "organization"]),
  targetId: z.string().min(1).max(100),
  reason: z.string().trim().min(20).max(3000),
});

export async function POST(request: Request) {
  let returnTo = "/dashboard/recruiter";
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "moderation_appeal", 8, 60);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const parsed = appealSchema.parse({
      targetType: formString(form, "targetType"),
      targetId: formString(form, "targetId"),
      reason: formString(form, "reason"),
    });
    const db = await ensureDatabase();
    let organizationId = parsed.targetId;
    if (parsed.targetType === "job") {
      const job = await db
        .prepare(
          `SELECT organization_id AS organizationId, status
           FROM jobs WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
        )
        .bind(parsed.targetId)
        .first<{ organizationId: string; status: string }>();
      if (!job || !["rejected", "suspended"].includes(job.status)) {
        throw new Error("not_appealable");
      }
      organizationId = job.organizationId;
      returnTo = `/dashboard/recruiter/jobs/${parsed.targetId}/preview`;
    } else {
      const organization = await db
        .prepare(
          `SELECT verification_status AS status FROM organizations
           WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
        )
        .bind(parsed.targetId)
        .first<{ status: string }>();
      if (!organization || !["rejected", "suspended"].includes(organization.status)) {
        throw new Error("not_appealable");
      }
      returnTo = "/dashboard/recruiter/organization";
    }
    await requireOrganizationRole(user.id, organizationId, ["owner", "admin"]);
    const pending = await db
      .prepare(
        `SELECT id FROM reports WHERE target_type = ? AND target_id = ?
         AND reason_code = 'appeal' AND status IN ('open','reviewing','appealed') LIMIT 1`,
      )
      .bind(parsed.targetType, parsed.targetId)
      .first();
    if (pending) throw new Error("already_appealed");
    const moderation = await db
      .prepare(
        `SELECT id FROM moderation_cases WHERE target_type = ? AND target_id = ?
         ORDER BY datetime(created_at) DESC LIMIT 1`,
      )
      .bind(parsed.targetType, parsed.targetId)
      .first<{ id: string }>();
    if (!moderation) throw new Error("case_missing");
    const appealId = crypto.randomUUID();
    await db.batch([
      db
        .prepare(
          `INSERT INTO reports
           (id, reporter_user_id, target_type, target_id, reason_code, details, status)
           VALUES (?, ?, ?, ?, 'appeal', ?, 'appealed')`,
        )
        .bind(
          appealId,
          user.id,
          parsed.targetType,
          parsed.targetId,
          parsed.reason,
        ),
      db
        .prepare(
          `UPDATE moderation_cases SET status = 'appealed',
           updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(moderation.id),
      db
        .prepare(
          `INSERT INTO moderation_events
           (id, case_id, actor_user_id, action, reason)
           VALUES (?, ?, ?, 'appeal_submitted', ?)`,
        )
        .bind(crypto.randomUUID(), moderation.id, user.id, parsed.reason),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: `${parsed.targetType}.appeal_submitted`,
      targetType: parsed.targetType,
      targetId: parsed.targetId,
      organizationId,
      metadata: { appealId },
    });
    return redirectResponse(request, `${returnTo}${returnTo.includes("?") ? "&" : "?"}appealed=1`);
  } catch (error) {
    const message =
      error instanceof Error && error.message === "already_appealed"
        ? "该事项已有待处理申诉。"
        : "申诉暂时无法提交；仅组织 Owner/Admin 可对被拒绝或暂停的事项申诉。";
    return redirectError(request, returnTo, message);
  }
}
