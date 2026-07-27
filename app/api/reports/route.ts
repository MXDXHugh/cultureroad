import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const reportSchema = z.object({
  targetType: z.enum(["job", "organization", "user"]),
  targetId: z.string().min(1).max(100),
  reasonCode: z.enum(["fake_job", "candidate_payment", "discrimination", "impersonation", "privacy", "suspicious_link", "other"]),
  details: z.string().trim().min(20).max(5000),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "report", 8, 60);
    const user = await getCurrentUser();
    const form = await request.formData();
    const parsed = reportSchema.safeParse({
      targetType: formString(form, "targetType"),
      targetId: formString(form, "targetId"),
      reasonCode: formString(form, "reasonCode"),
      details: formString(form, "details"),
    });
    if (!parsed.success) return redirectError(request, "/report", "请提供完整、具体的举报信息。");
    const db = await ensureDatabase();
    const reportId = crypto.randomUUID();
    const caseId = crypto.randomUUID();
    await db.batch([
      db
        .prepare(
          `INSERT INTO reports
           (id, reporter_user_id, target_type, target_id, reason_code, details, status)
           VALUES (?, ?, ?, ?, ?, ?, 'open')`,
        )
        .bind(reportId, user?.id ?? null, parsed.data.targetType, parsed.data.targetId, parsed.data.reasonCode, parsed.data.details),
      db
        .prepare(
          `INSERT INTO moderation_cases
           (id, target_type, target_id, status, risk_flags_json, opened_by_user_id)
           VALUES (?, 'report', ?, 'open', ?, ?)`,
        )
        .bind(caseId, reportId, JSON.stringify([{ code: parsed.data.reasonCode, severity: "warning", message: "User-submitted report awaiting human review." }]), user?.id ?? null),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user?.id,
      actorType: user ? "user" : "system",
      action: "report.submitted",
      targetType: "report",
      targetId: reportId,
      metadata: { reasonCode: parsed.data.reasonCode, targetType: parsed.data.targetType },
    });
    return redirectResponse(request, `/report?submitted=1&type=${parsed.data.targetType}&id=${encodeURIComponent(parsed.data.targetId)}`);
  } catch {
    return redirectError(request, "/report", "举报暂时无法提交，请稍后重试。");
  }
}
