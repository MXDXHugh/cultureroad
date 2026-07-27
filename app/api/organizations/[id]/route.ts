import { organizationSchema } from "@/domain/organizations";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const fields = [
  "name",
  "nameEn",
  "disciplineId",
  "organizationType",
  "sizeBand",
  "country",
  "city",
  "websiteUrl",
  "emailDomain",
  "summary",
  "mission",
  "accessibilityStatement",
  "isCulturalSector",
] as const;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const returnTo = `/dashboard/recruiter/organization/${id}/edit`;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "organization_update", 20, 60);
    const user = await requireApiUser(["recruiter"]);
    await requireOrganizationRole(user.id, id, ["owner", "admin"]);
    const form = await request.formData();
    const parsed = organizationSchema.safeParse(
      Object.fromEntries(fields.map((key) => [key, formString(form, key)])),
    );
    if (!parsed.success) {
      return redirectError(
        request,
        returnTo,
        parsed.error.issues[0]?.message ?? "请检查组织信息。",
      );
    }
    const db = await ensureDatabase();
    const existing = await db
      .prepare(
        `SELECT name, discipline_id AS disciplineId, website_url AS websiteUrl,
         email_domain AS emailDomain, is_cultural_sector AS isCulturalSector,
         verification_status AS verificationStatus
         FROM organizations WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      )
      .bind(id)
      .first<{
        name: string;
        disciplineId: string;
        websiteUrl: string;
        emailDomain: string;
        isCulturalSector: number;
        verificationStatus: string;
      }>();
    if (!existing) throw new Error("not_found");
    const criticalChanged =
      existing.name !== parsed.data.name ||
      existing.disciplineId !== parsed.data.disciplineId ||
      existing.websiteUrl !== parsed.data.websiteUrl ||
      existing.emailDomain !== parsed.data.emailDomain ||
      Boolean(existing.isCulturalSector) !== parsed.data.isCulturalSector;
    const verificationStatus =
      criticalChanged && existing.verificationStatus === "verified"
        ? "needs_information"
        : existing.verificationStatus;
    await db
      .prepare(
        `UPDATE organizations SET name = ?, name_en = ?, discipline_id = ?,
         organization_type = ?, size_band = ?, country = ?, city = ?,
         website_url = ?, email_domain = ?, summary = ?, mission = ?,
         accessibility_statement = ?, is_cultural_sector = ?,
         verification_status = ?,
         critical_fields_changed_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE critical_fields_changed_at END,
         updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      )
      .bind(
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
        verificationStatus,
        criticalChanged ? 1 : 0,
        id,
      )
      .run();
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "organization.updated",
      targetType: "organization",
      targetId: id,
      organizationId: id,
      metadata: {
        criticalChanged,
        verificationFrom: existing.verificationStatus,
        verificationTo: verificationStatus,
      },
    });
    return redirectResponse(request, `${returnTo}?updated=1`);
  } catch {
    return redirectError(request, returnTo, "组织信息暂时无法更新。");
  }
}
