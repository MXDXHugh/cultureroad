import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  const user = await requireApiUser(["seeker"]);
  const db = await ensureDatabase();
  const [profile, seeker, resumes, portfolio, savedJobs, searches, applications, events, notifications] = await Promise.all([
    db.prepare("SELECT display_name, locale, timezone, created_at, updated_at FROM user_profiles WHERE user_id = ?").bind(user.id).first(),
    db.prepare("SELECT * FROM seeker_profiles WHERE user_id = ?").bind(user.id).first(),
    db.prepare("SELECT id, name, original_name, mime_type, size_bytes, is_default, created_at FROM resumes WHERE user_id = ? AND deleted_at IS NULL").bind(user.id).all(),
    db.prepare("SELECT * FROM portfolio_items WHERE user_id = ?").bind(user.id).all(),
    db.prepare("SELECT job_id, created_at FROM saved_jobs WHERE user_id = ?").bind(user.id).all(),
    db.prepare("SELECT id, name, query_json, created_at FROM saved_searches WHERE user_id = ?").bind(user.id).all(),
    db.prepare("SELECT id, job_id, resume_id, cover_letter, status, stage, submitted_at, withdrawn_at, created_at FROM applications WHERE seeker_user_id = ?").bind(user.id).all(),
    db.prepare("SELECT e.* FROM application_events e JOIN applications a ON a.id = e.application_id WHERE a.seeker_user_id = ? AND e.visible_to_seeker = 1").bind(user.id).all(),
    db.prepare("SELECT type, title, body, action_url, read_at, created_at FROM notifications WHERE user_id = ?").bind(user.id).all(),
  ]);
  const payload = { exportedAt: new Date().toISOString(), account: { id: user.id, email: user.email, role: user.role }, profile, seeker, resumes: resumes.results, portfolio: portfolio.results, savedJobs: savedJobs.results, savedSearches: searches.results, applications: applications.results, visibleApplicationEvents: events.results, notifications: notifications.results };
  await writeAuditLog({ request, actorUserId: user.id, action: "user.data_exported", targetType: "user", targetId: user.id });
  return Response.json(payload, { headers: { "content-disposition": `attachment; filename="culturepath-data-${new Date().toISOString().slice(0, 10)}.json"`, "cache-control": "private, no-store" } });
}
