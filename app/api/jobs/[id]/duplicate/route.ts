import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, slugify } from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["recruiter"]);
    const db = await ensureDatabase();
    const source = await db
      .prepare("SELECT organization_id AS organizationId, title FROM jobs WHERE id = ? LIMIT 1")
      .bind(id)
      .first<{ organizationId: string; title: string }>();
    if (!source) throw new Error("not_found");
    await requireOrganizationRole(user.id, source.organizationId, ["owner", "admin", "recruiter"]);
    const newId = crypto.randomUUID();
    const newTitle = `${source.title}（副本）`;
    const newSlug = `${slugify(newTitle)}-${newId.slice(0, 6)}`;
    await db.batch([
      db.prepare(
        `INSERT INTO jobs
         (id, slug, organization_id, created_by_user_id, title, language, function_id,
          employment_type, experience_level, vacancy_count, country, city, address,
          is_address_public, work_mode, remote_regions_json, weekly_hours, salary_min,
          salary_max, currency, pay_period, benefits, contract_start_date, contract_end_date,
          expected_start_date, application_deadline, summary, responsibilities, requirements,
          preferred_qualifications, skills_json, application_method, external_application_url,
          application_email, contact_name, is_contact_public, hiring_process, visa_support,
          accessibility_support, edi_statement, status, featured)
         SELECT ?, ?, organization_id, ?, ?, language, function_id, employment_type,
          experience_level, vacancy_count, country, city, address, is_address_public,
          work_mode, remote_regions_json, weekly_hours, salary_min, salary_max, currency,
          pay_period, benefits, contract_start_date, contract_end_date, expected_start_date,
          datetime('now', '+30 days'), summary, responsibilities, requirements,
          preferred_qualifications, skills_json, application_method, external_application_url,
          application_email, contact_name, is_contact_public, hiring_process, visa_support,
          accessibility_support, edi_statement, 'draft', 0
         FROM jobs WHERE id = ?`,
      )
        .bind(newId, newSlug, user.id, newTitle, id),
      db
        .prepare(
          `INSERT INTO job_status_events
           (id, job_id, from_status, to_status, actor_user_id, reason)
           VALUES (?, ?, NULL, 'draft', ?, 'duplicated_from_existing_job')`,
        )
        .bind(crypto.randomUUID(), newId, user.id),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "job.duplicated",
      targetType: "job",
      targetId: newId,
      organizationId: source.organizationId,
      metadata: { sourceJobId: id },
    });
    return redirectResponse(request, `/dashboard/recruiter/jobs/${newId}/preview?created=1`);
  } catch {
    return redirectError(request, `/dashboard/recruiter/jobs/${id}/preview`, "职位暂时无法复制。");
  }
}
