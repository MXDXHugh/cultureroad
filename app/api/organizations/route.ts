import { organizationSchema } from "@/domain/organizations";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit, slugify } from "@/lib/security";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "organization_create", 6, 60);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const parsed = organizationSchema.safeParse(Object.fromEntries(
      ["name", "nameEn", "disciplineId", "organizationType", "sizeBand", "country", "city", "websiteUrl", "emailDomain", "summary", "mission", "accessibilityStatement", "isCulturalSector"]
        .map((key) => [key, formString(form, key)]),
    ));
    if (!parsed.success) {
      return redirectError(request, "/dashboard/recruiter/organization", parsed.error.issues[0]?.message ?? "请检查组织信息。");
    }
    const db = await ensureDatabase();
    const id = crypto.randomUUID();
    const slug = `${slugify(parsed.data.name)}-${id.slice(0, 6)}`;
    await db.batch([
      db
        .prepare(
          `INSERT INTO organizations
           (id, slug, name, name_en, discipline_id, organization_type, size_band,
            country, city, website_url, email_domain, summary, mission,
            accessibility_statement, is_cultural_sector, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_submitted')`,
        )
        .bind(
          id,
          slug,
          parsed.data.name,
          parsed.data.nameEn || null,
          parsed.data.disciplineId,
          parsed.data.organizationType,
          parsed.data.sizeBand,
          parsed.data.country,
          parsed.data.city,
          parsed.data.websiteUrl,
          parsed.data.emailDomain,
          parsed.data.summary,
          parsed.data.mission,
          parsed.data.accessibilityStatement,
          parsed.data.isCulturalSector ? 1 : 0,
        ),
      db
        .prepare(
          `INSERT INTO organization_members
           (id, organization_id, user_id, role, accepted_at)
           VALUES (?, ?, ?, 'owner', CURRENT_TIMESTAMP)`,
        )
        .bind(crypto.randomUUID(), id, user.id),
      db
        .prepare(
          `INSERT INTO organization_member_events
           (id, organization_id, member_user_id, actor_user_id, event_type, to_role, reason)
           VALUES (?, ?, ?, ?, 'owner_created', 'owner', 'organization_created')`,
        )
        .bind(crypto.randomUUID(), id, user.id, user.id),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "organization.created",
      targetType: "organization",
      targetId: id,
      organizationId: id,
    });
    return redirectResponse(request, `/dashboard/recruiter/organization?created=1&organization=${id}`);
  } catch {
    return redirectError(request, "/dashboard/recruiter/organization", "组织暂时无法创建。");
  }
}
