import { z } from "zod";
import { jobSearchSchema } from "@/db/repository";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  query: z.string().trim().max(1500),
  frequency: z.enum(["daily", "weekly"]),
});

const manageSchema = z.object({
  searchId: z.string().uuid(),
  operation: z.enum(["toggle", "frequency", "delete"]),
  frequency: z.enum(["daily", "weekly"]).optional(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "saved_search_manage", 30, 60);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    const operation = formString(form, "operation") || "create";
    const db = await ensureDatabase();

    if (operation !== "create") {
      const parsed = manageSchema.safeParse({
        searchId: formString(form, "searchId"),
        operation,
        frequency: formString(form, "frequency") || undefined,
      });
      if (!parsed.success || (operation === "frequency" && !parsed.data.frequency)) {
        throw new Error("invalid");
      }
      const owned = await db
        .prepare(
          `SELECT s.id, a.id AS alertId, a.is_active AS isActive
           FROM saved_searches s LEFT JOIN job_alerts a ON a.saved_search_id = s.id
           WHERE s.id = ? AND s.user_id = ? LIMIT 1`,
        )
        .bind(parsed.data.searchId, user.id)
        .first<{ id: string; alertId: string | null; isActive: number | null }>();
      if (!owned) throw new Error("not_found");

      if (operation === "delete") {
        if (formString(form, "confirm") !== "on") throw new Error("confirmation_required");
        await db.batch([
          db.prepare("DELETE FROM job_alerts WHERE saved_search_id = ?").bind(owned.id),
          db
            .prepare("DELETE FROM saved_searches WHERE id = ? AND user_id = ?")
            .bind(owned.id, user.id),
        ]);
      } else if (operation === "toggle") {
        await db
          .prepare(
            `UPDATE job_alerts SET is_active = ?,
             next_run_at = CASE WHEN ? = 1 THEN COALESCE(next_run_at, datetime('now', '+1 day')) ELSE next_run_at END,
             updated_at = CURRENT_TIMESTAMP WHERE saved_search_id = ?`,
          )
          .bind(owned.isActive ? 0 : 1, owned.isActive ? 0 : 1, owned.id)
          .run();
      } else {
        const interval = parsed.data.frequency === "daily" ? 86_400_000 : 604_800_000;
        await db
          .prepare(
            `UPDATE job_alerts SET frequency = ?, next_run_at = ?,
             updated_at = CURRENT_TIMESTAMP WHERE saved_search_id = ?`,
          )
          .bind(
            parsed.data.frequency,
            new Date(Date.now() + interval).toISOString(),
            owned.id,
          )
          .run();
      }
      await writeAuditLog({
        request,
        actorUserId: user.id,
        action: `job_alert.${operation}`,
        targetType: "saved_search",
        targetId: owned.id,
      });
      return redirectResponse(request, `/dashboard/seeker/searches?updated=${operation}`);
    }

    const parsed = createSchema.safeParse({
      name: formString(form, "name"),
      query: formString(form, "query"),
      frequency: formString(form, "frequency"),
    });
    if (!parsed.success) throw new Error("invalid");
    const queryParams = new URLSearchParams(parsed.data.query.replace(/^\?/, ""));
    queryParams.delete("page");
    const validated = jobSearchSchema.safeParse(Object.fromEntries(queryParams));
    if (!validated.success) throw new Error("invalid_query");
    const normalized = Object.fromEntries(
      Array.from(queryParams.entries()).filter(([, value]) => value.trim().length > 0),
    );
    const searchId = crypto.randomUUID();
    const nextRun = new Date(
      Date.now() + (parsed.data.frequency === "daily" ? 86_400_000 : 604_800_000),
    ).toISOString();
    await db.batch([
      db
        .prepare(
          "INSERT INTO saved_searches (id, user_id, name, query_json) VALUES (?, ?, ?, ?)",
        )
        .bind(searchId, user.id, parsed.data.name, JSON.stringify(normalized)),
      db
        .prepare(
          `INSERT INTO job_alerts (id, saved_search_id, frequency, next_run_at)
           VALUES (?, ?, ?, ?)`,
        )
        .bind(crypto.randomUUID(), searchId, parsed.data.frequency, nextRun),
    ]);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "job_alert.created",
      targetType: "saved_search",
      targetId: searchId,
    });
    return redirectResponse(request, "/dashboard/seeker/searches?created=1");
  } catch {
    return redirectError(request, "/dashboard/seeker/searches", "职位提醒暂时无法保存。");
  }
}
