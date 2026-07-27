import { applicationDraftSchema } from "@/domain/applications";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

export async function POST(request: Request) {
  let jobId = "";
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "application_draft", 30, 60);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    jobId = formString(form, "jobId");
    const parsed = applicationDraftSchema.safeParse({
      jobId,
      resumeId: formString(form, "resumeId"),
      coverLetter: formString(form, "coverLetter"),
    });
    if (!parsed.success) {
      return redirectError(
        request,
        `/dashboard/seeker/applications/new?job=${encodeURIComponent(jobId)}`,
        parsed.error.issues[0]?.message ?? "请检查申请内容。",
        String(parsed.error.issues[0]?.path[0] ?? ""),
      );
    }
    const db = await ensureDatabase();
    const [job, resume, existing] = await Promise.all([
      db
        .prepare(
          `SELECT id FROM jobs WHERE id = ? AND status = 'published'
           AND application_method = 'internal'
           AND datetime(application_deadline) > datetime('now') LIMIT 1`,
        )
        .bind(parsed.data.jobId)
        .first(),
      db
        .prepare("SELECT id FROM resumes WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1")
        .bind(parsed.data.resumeId, user.id)
        .first(),
      db
        .prepare("SELECT id, status FROM applications WHERE seeker_user_id = ? AND job_id = ? LIMIT 1")
        .bind(user.id, parsed.data.jobId)
        .first<{ id: string; status: string }>(),
    ]);
    if (!job) throw new Error("job_unavailable");
    if (!resume) throw new Error("resume_forbidden");
    if (existing?.status === "submitted") throw new Error("already_submitted");
    const applicationId = existing?.id ?? crypto.randomUUID();
    if (existing) {
      await db
        .prepare(
          `UPDATE applications SET resume_id = ?, cover_letter = ?,
           updated_at = CURRENT_TIMESTAMP WHERE id = ? AND seeker_user_id = ?`,
        )
        .bind(parsed.data.resumeId, parsed.data.coverLetter, applicationId, user.id)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO applications
           (id, job_id, seeker_user_id, resume_id, cover_letter, status, stage)
           VALUES (?, ?, ?, ?, ?, 'draft', 'new')`,
        )
        .bind(applicationId, parsed.data.jobId, user.id, parsed.data.resumeId, parsed.data.coverLetter)
        .run();
    }
    const answers = Array.from(form.entries())
      .filter(([key, value]) => key.startsWith("question:") && typeof value === "string")
      .map(([key, value]) => ({
        questionId: key.slice("question:".length),
        answer: String(value).trim().slice(0, 3000),
      }))
      .filter((answer) => answer.questionId && answer.answer);
    if (answers.length) {
      const allowed = await db
        .prepare(
          `SELECT id, is_required AS isRequired FROM screening_questions
           WHERE job_id = ? AND is_compliant = 1`,
        )
        .bind(parsed.data.jobId)
        .all<{ id: string; isRequired: number }>();
      const allowedIds = new Set(allowed.results.map((question) => question.id));
      const answerStatements = answers
        .filter((answer) => allowedIds.has(answer.questionId))
        .map((answer) =>
          db
            .prepare(
              `INSERT INTO application_answers (id, application_id, question_id, answer)
               VALUES (?, ?, ?, ?)
               ON CONFLICT(application_id, question_id)
               DO UPDATE SET answer = excluded.answer, updated_at = CURRENT_TIMESTAMP`,
            )
            .bind(crypto.randomUUID(), applicationId, answer.questionId, answer.answer),
        );
      if (answerStatements.length) await db.batch(answerStatements);
    }
    await db
      .prepare(
        `INSERT INTO application_events
         (id, application_id, event_type, actor_user_id, visible_to_seeker)
         VALUES (?, ?, 'draft_saved', ?, 1)`,
      )
      .bind(crypto.randomUUID(), applicationId, user.id)
      .run();
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "application.draft_saved",
      targetType: "application",
      targetId: applicationId,
    });
    return redirectResponse(request, `/dashboard/seeker/applications/${applicationId}?saved=1`);
  } catch (error) {
    const message =
      error instanceof Error && error.message === "job_unavailable"
        ? "该职位已停止接受申请。"
        : error instanceof Error && error.message === "resume_forbidden"
          ? "所选简历不可用。"
          : "申请草稿暂时无法保存。";
    return redirectError(request, `/dashboard/seeker/applications/new?job=${encodeURIComponent(jobId)}`, message);
  }
}
