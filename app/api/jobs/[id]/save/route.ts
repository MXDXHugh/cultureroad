import { ensureDatabase } from "@/db/bootstrap";
import { AuthorizationError, requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { redirectResponse, safeReturnPath } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const returnTo = safeReturnPath(new URL(request.url).searchParams.get("returnTo"), "/dashboard/seeker/saved");
  let user;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "save_job", 60, 60);
    user = await requireApiUser(["seeker"]);
  } catch (error) {
    if (error instanceof AuthorizationError && error.status === 401) {
      return redirectResponse(request, `/auth/sign-in?returnTo=${encodeURIComponent(returnTo)}`);
    }
    throw error;
  }
  const db = await ensureDatabase();
  const job = await db
    .prepare("SELECT id FROM jobs WHERE id = ? AND deleted_at IS NULL LIMIT 1")
    .bind(id)
    .first();
  if (!job) return new Response("Not found", { status: 404 });
  const existing = await db
    .prepare("SELECT job_id FROM saved_jobs WHERE user_id = ? AND job_id = ?")
    .bind(user.id, id)
    .first();
  if (existing) {
    await db.prepare("DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?").bind(user.id, id).run();
  } else {
    await db
      .prepare("INSERT INTO saved_jobs (user_id, job_id) VALUES (?, ?)")
      .bind(user.id, id)
      .run();
  }
  await writeAuditLog({
    request,
    actorUserId: user.id,
    action: existing ? "job.unsaved" : "job.saved",
    targetType: "job",
    targetId: id,
  });
  return redirectResponse(request, returnTo);
}
