import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const autosaveSchema = z.object({
  organizationId: z.string().min(1).max(80),
  payload: z.record(z.string(), z.string().max(4000)).refine(
    (payload) => JSON.stringify(payload).length <= 64_000,
    "payload_too_large",
  ),
});

export async function GET() {
  const user = await requireApiUser(["recruiter"]);
  const db = await ensureDatabase();
  const draft = await db
    .prepare(
      `SELECT a.organization_id AS organizationId, a.payload_json AS payloadJson,
       a.updated_at AS updatedAt
       FROM job_form_autosaves a
       JOIN organization_members m ON m.organization_id = a.organization_id
       WHERE a.user_id = ? AND m.user_id = ? AND m.accepted_at IS NOT NULL
         AND m.role IN ('owner','admin','recruiter')
       LIMIT 1`,
    )
    .bind(user.id, user.id)
    .first<{ organizationId: string; payloadJson: string; updatedAt: string }>();
  if (!draft) return Response.json({ payload: null });
  try {
    return Response.json({
      organizationId: draft.organizationId,
      payload: JSON.parse(draft.payloadJson) as Record<string, string>,
      updatedAt: draft.updatedAt,
    });
  } catch {
    return Response.json({ payload: null });
  }
}

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "job_autosave", 120, 60);
    const user = await requireApiUser(["recruiter"]);
    const parsed = autosaveSchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
    await requireOrganizationRole(user.id, parsed.data.organizationId, ["owner", "admin", "recruiter"]);
    const db = await ensureDatabase();
    await db
      .prepare(
        `INSERT INTO job_form_autosaves
         (user_id, organization_id, payload_json)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           organization_id = excluded.organization_id,
           payload_json = excluded.payload_json,
           updated_at = CURRENT_TIMESTAMP`,
      )
      .bind(user.id, parsed.data.organizationId, JSON.stringify(parsed.data.payload))
      .run();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 403 });
  }
}
