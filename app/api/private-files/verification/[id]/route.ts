import { env } from "cloudflare:workers";
import { ensureDatabase } from "@/db/bootstrap";
import { AuthorizationError, requireApiUser, requireOrganizationRole } from "@/lib/auth";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  let user;
  try {
    user = await requireApiUser();
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Unauthorized", { status: error.status });
    throw error;
  }
  const { id: requestId } = await context.params;
  const db = await ensureDatabase();
  const document = await db
    .prepare(
      `SELECT d.storage_key AS storageKey, d.original_name AS originalName,
       r.organization_id AS organizationId
       FROM organization_verification_documents d
       JOIN organization_verification_requests r ON r.id = d.request_id
       WHERE d.request_id = ? ORDER BY datetime(d.created_at) DESC LIMIT 1`,
    )
    .bind(requestId)
    .first<{ storageKey: string; originalName: string; organizationId: string }>();
  if (!document) return new Response("Not found", { status: 404 });
  if (user.role !== "admin") {
    if (user.role !== "recruiter") return new Response("Forbidden", { status: 403 });
    try {
      await requireOrganizationRole(user.id, document.organizationId, ["owner", "admin"]);
    } catch {
      return new Response("Forbidden", { status: 403 });
    }
  }
  const object = await env.FILES.get(document.storageKey);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(document.originalName)}`,
      "cache-control": "private, no-store, max-age=0",
      "x-content-type-options": "nosniff",
    },
  });
}
