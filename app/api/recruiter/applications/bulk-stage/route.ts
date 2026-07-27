import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { emailLayout, notifyUser } from "@/lib/email";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const stageSchema = z.enum([
  "new",
  "reviewing",
  "shortlisted",
  "interview",
  "offer",
  "hired",
  "rejected",
]);

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "application_bulk_stage", 20, 60);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const ids = Array.from(
      new Set(
        form
          .getAll("applicationId")
          .filter((value): value is string => typeof value === "string")
          .slice(0, 50),
      ),
    );
    const stage = stageSchema.parse(formString(form, "stage"));
    const reason = formString(form, "reason").trim().slice(0, 1000);
    if (!ids.length || reason.length < 5) throw new Error("invalid");
    if (["offer", "hired", "rejected"].includes(stage) && formString(form, "confirm") !== "on") {
      throw new Error("confirmation_required");
    }
    const db = await ensureDatabase();
    const placeholders = ids.map(() => "?").join(",");
    const applications = await db
      .prepare(
        `SELECT a.id, a.stage, a.seeker_user_id AS seekerUserId,
         j.organization_id AS organizationId, j.title AS jobTitle
         FROM applications a JOIN jobs j ON j.id = a.job_id
         WHERE a.id IN (${placeholders}) AND a.status = 'submitted'`,
      )
      .bind(...ids)
      .all<{
        id: string;
        stage: string;
        seekerUserId: string;
        organizationId: string;
        jobTitle: string;
      }>();
    if (applications.results.length !== ids.length) throw new Error("not_found");
    for (const organizationId of new Set(applications.results.map((item) => item.organizationId))) {
      await requireOrganizationRole(user.id, organizationId, ["owner", "admin", "recruiter"]);
    }
    const batchId = crypto.randomUUID();
    const statements = [];
    for (const application of applications.results) {
      statements.push(
        db
          .prepare("UPDATE applications SET stage = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
          .bind(stage, application.id),
        db
          .prepare(
            `INSERT INTO application_events
             (id, application_id, event_type, from_value, to_value, actor_user_id,
              visible_to_seeker, metadata_json)
             VALUES (?, ?, 'stage_changed', ?, ?, ?, 1, ?)`,
          )
          .bind(
            crypto.randomUUID(),
            application.id,
            application.stage,
            stage,
            user.id,
            JSON.stringify({ reason, batchId }),
          ),
      );
    }
    await db.batch(statements);
    for (const application of applications.results) {
      const actionPath = `/dashboard/seeker/applications/${application.id}`;
      const actionUrl = new URL(actionPath, request.url).toString();
      const subject = `申请状态更新：${application.jobTitle}`;
      await notifyUser({
        userId: application.seekerUserId,
        type: "application_status",
        subject,
        text: `${reason}\n${actionUrl}`,
        html: emailLayout(subject, reason, actionUrl),
        actionUrl: actionPath,
        idempotencyKey: `application-bulk-stage:${batchId}:${application.id}`,
        preference: "application_updates",
      });
    }
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "application.bulk_stage_changed",
      targetType: "application",
      targetId: batchId,
      metadata: { applicationCount: ids.length, toStage: stage },
    });
    return redirectResponse(request, "/dashboard/recruiter/applications?bulkUpdated=1");
  } catch {
    return redirectError(request, "/dashboard/recruiter/applications", "批量移动申请阶段失败。");
  }
}
