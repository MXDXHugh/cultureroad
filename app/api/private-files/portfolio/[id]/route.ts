import { env } from "cloudflare:workers";
import { ensureDatabase } from "@/db/bootstrap";
import { AuthorizationError, requireApiUser } from "@/lib/auth";
import { canReadPrivateSeekerAsset } from "@/domain/permissions";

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
  const access =
    user.role === "recruiter"
      ? await db
          .prepare(
            `SELECT
               EXISTS (
                 SELECT 1 FROM applications a
                 JOIN jobs j ON j.id = a.job_id
                 JOIN organization_members m ON m.organization_id = j.organization_id
                 WHERE a.seeker_user_id = ? AND a.status = 'submitted'
                   AND m.user_id = ? AND m.accepted_at IS NOT NULL
               ) AS hasSubmittedApplication,
               EXISTS (
                 SELECT 1 FROM seeker_profiles s
                 WHERE s.user_id = ? AND s.visibility = 'verified_recruiters'
                   AND EXISTS (
                     SELECT 1 FROM organization_members m
                     JOIN organizations o ON o.id = m.organization_id
                     WHERE m.user_id = ? AND m.accepted_at IS NOT NULL
                       AND o.verification_status = 'verified' AND o.deleted_at IS NULL
                   )
               ) AS profileOpen`,
          )
          .bind(item.userId, user.id, item.userId, user.id)
          .first<{ hasSubmittedApplication: number; profileOpen: number }>()
      : null;
  if (
    !canReadPrivateSeekerAsset({
      requesterRole: user.role,
      isOwner: item.userId === user.id,
      hasSubmittedApplication: Boolean(access?.hasSubmittedApplication),
      profileOpenToVerifiedRecruiter: Boolean(access?.profileOpen),
    })
  ) {
    return new Response("Forbidden", { status: 403 });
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
