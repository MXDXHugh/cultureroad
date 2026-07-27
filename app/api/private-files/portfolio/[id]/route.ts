import { env } from "cloudflare:workers";
import { ensureDatabase } from "@/db/bootstrap";
import { AuthorizationError, requireApiUser } from "@/lib/auth";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  let user;
  try {
    user = await requireApiUser();
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Unauthorized", { status: error.status });
    throw error;
  }
  const { id } = await context.params;
  const db = await ensureDatabase();
  const item = await db
    .prepare(
      `SELECT p.user_id AS userId, p.image_keys_json AS imageKeysJson
       FROM portfolio_items p WHERE p.id = ? LIMIT 1`,
    )
    .bind(id)
    .first<{ userId: string; imageKeysJson: string }>();
  if (!item) return new Response("Not found", { status: 404 });
  if (user.role !== "admin" && item.userId !== user.id) {
    const authorized =
      user.role === "recruiter"
        ? await db
            .prepare(
              `SELECT a.id FROM applications a
               JOIN jobs j ON j.id = a.job_id
               JOIN organization_members m ON m.organization_id = j.organization_id
               WHERE a.user_id = ? AND a.status = 'submitted'
                 AND m.user_id = ? AND m.accepted_at IS NOT NULL LIMIT 1`,
            )
            .bind(item.userId, user.id)
            .first()
        : null;
    if (!authorized) return new Response("Forbidden", { status: 403 });
  }
  const keys = safeList(item.imageKeysJson);
  if (!keys[0]) return new Response("Not found", { status: 404 });
  const object = await env.FILES.get(keys[0]);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "content-type": object.httpMetadata?.contentType ?? "application/octet-stream",
      "cache-control": "private, no-store, max-age=0",
      "x-content-type-options": "nosniff",
    },
  });
}

function safeList(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}
