import { recruiterNoteSchema } from "@/domain/applications";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const parsed = recruiterNoteSchema.safeParse({ applicationId: id, body: formString(form, "body") });
    if (!parsed.success) throw new Error("invalid_note");
    const db = await ensureDatabase();
    const application = await db
      .prepare(
        `SELECT j.organization_id AS organizationId FROM applications a
         JOIN jobs j ON j.id = a.job_id WHERE a.id = ? LIMIT 1`,
      )
      .bind(id)
      .first<{ organizationId: string }>();
    if (!application) throw new Error("not_found");
    await requireOrganizationRole(user.id, application.organizationId, ["owner", "admin", "recruiter"]);
    const noteId = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO recruiter_notes (id, application_id, author_user_id, body)
         VALUES (?, ?, ?, ?)`,
      )
      .bind(noteId, id, user.id, parsed.data.body)
      .run();
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "application.internal_note_added",
      targetType: "recruiter_note",
      targetId: noteId,
      organizationId: application.organizationId,
    });
    return redirectResponse(request, `/dashboard/recruiter/applications?application=${id}`);
  } catch {
    return redirectError(request, `/dashboard/recruiter/applications?application=${id}`, "内部备注暂时无法保存。");
  }
}
