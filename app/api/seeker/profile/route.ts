import { seekerProfileSchema } from "@/domain/applications";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    const parsed = seekerProfileSchema.safeParse({
      displayName: formString(form, "displayName"),
      professionalTitle: formString(form, "professionalTitle"),
      country: formString(form, "country"),
      city: formString(form, "city"),
      bio: formString(form, "bio"),
      skills: formString(form, "skills"),
      languages: formString(form, "languages"),
      workAuthorization: formString(form, "workAuthorization"),
      availableFrom: formString(form, "availableFrom"),
      websiteUrl: formString(form, "websiteUrl"),
      visibility: formString(form, "visibility"),
    });
    if (!parsed.success) {
      return redirectError(request, "/dashboard/seeker/profile", parsed.error.issues[0]?.message ?? "请检查档案信息。");
    }
    const db = await ensureDatabase();
    await db.batch([
      db
        .prepare("UPDATE user_profiles SET display_name = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?")
        .bind(parsed.data.displayName, user.id),
      db
        .prepare(
          `UPDATE seeker_profiles SET professional_title = ?, country = ?, city = ?, bio = ?,
           skills_json = ?, languages_json = ?, work_authorization = ?, available_from = ?,
           website_url = ?, visibility = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
        )
        .bind(
          parsed.data.professionalTitle,
          parsed.data.country,
          parsed.data.city,
          parsed.data.bio,
          JSON.stringify(toList(parsed.data.skills)),
          JSON.stringify(toList(parsed.data.languages)),
          parsed.data.workAuthorization,
          parsed.data.availableFrom || null,
          parsed.data.websiteUrl || null,
          parsed.data.visibility,
          user.id,
        ),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "seeker.profile_updated",
      targetType: "seeker_profile",
      targetId: user.id,
      metadata: { visibility: parsed.data.visibility },
    });
    return redirectResponse(request, "/dashboard/seeker/profile?saved=1");
  } catch {
    return redirectError(request, "/dashboard/seeker/profile", "档案暂时无法保存。");
  }
}

function toList(value: string) {
  return value
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 50);
}
