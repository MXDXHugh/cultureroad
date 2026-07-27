import { ensureDatabase } from "@/db/bootstrap";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const db = await ensureDatabase();
  const job = await db
    .prepare(
      `SELECT external_application_url AS url, organization_id AS organizationId
       FROM jobs WHERE id = ? AND status = 'published'
       AND application_method = 'external_url'
       AND datetime(application_deadline) > datetime('now') LIMIT 1`,
    )
    .bind(id)
    .first<{ url: string; organizationId: string }>();
  if (!job?.url) return new Response("External application unavailable", { status: 410 });
  const target = new URL(job.url);
  if (!["http:", "https:"].includes(target.protocol)) return new Response("Unsafe URL", { status: 400 });
  const user = await getCurrentUser();
  await writeAuditLog({
    request,
    actorUserId: user?.id,
    actorType: user ? "user" : "system",
    action: "external_application.opened",
    targetType: "job",
    targetId: id,
    organizationId: job.organizationId,
  });
  return Response.redirect(target, 302);
}
