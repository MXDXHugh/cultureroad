import { env } from "cloudflare:workers";
import { ensureDatabase } from "@/db/bootstrap";
import { AuthorizationError, canAccessResume, requireApiUser } from "@/lib/auth";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  let user;
  try {
    user = await requireApiUser();
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Unauthorized", { status: error.status });
    throw error;
  }
  const { id } = await context.params;
  if (!(await canAccessResume(user, id))) return new Response("Forbidden", { status: 403 });
  const db = await ensureDatabase();
  const resume = await db
    .prepare(
      `SELECT storage_key AS storageKey, original_name AS originalName
       FROM resumes WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
    )
    .bind(id)
    .first<{ storageKey: string; originalName: string }>();
  if (!resume) return new Response("Not found", { status: 404 });
  const object = await env.FILES.get(resume.storageKey);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(resume.originalName)}`,
      "cache-control": "private, no-store, max-age=0",
      "x-content-type-options": "nosniff",
    },
  });
}
