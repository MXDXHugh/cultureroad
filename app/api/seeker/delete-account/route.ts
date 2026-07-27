import { ensureDatabase } from "@/db/bootstrap";
import { destroySession, requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    if (formString(form, "confirmation") !== "DELETE") throw new Error("confirmation");
    const db = await ensureDatabase();
    await writeAuditLog({ request, actorUserId: user.id, action: "user.deletion_requested", targetType: "user", targetId: user.id });
    await db.batch([
      db.prepare("UPDATE resumes SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?").bind(user.id),
      db.prepare("DELETE FROM saved_jobs WHERE user_id = ?").bind(user.id),
      db.prepare("DELETE FROM saved_searches WHERE user_id = ?").bind(user.id),
      db.prepare("UPDATE applications SET cover_letter = '[deleted by user]', updated_at = CURRENT_TIMESTAMP WHERE seeker_user_id = ? AND status = 'draft'").bind(user.id),
      db.prepare("DELETE FROM seeker_profiles WHERE user_id = ?").bind(user.id),
      db.prepare("UPDATE user_profiles SET display_name = 'Deleted user', avatar_key = NULL, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?").bind(user.id),
      db.prepare("UPDATE users SET email = ?, status = 'deleted', password_hash = NULL, deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(`deleted-${user.id}@invalid.local`, user.id),
      db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
    ]);
    await destroySession();
    return redirectResponse(request, "/?accountDeleted=1");
  } catch {
    return redirectError(request, "/dashboard/seeker/privacy", "账户删除确认失败。");
  }
}
