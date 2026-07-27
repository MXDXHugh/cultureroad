import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

const schema = z.object({ name: z.string().trim().min(2).max(80), query: z.string().trim().max(100), frequency: z.enum(["daily", "weekly"]) });

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    const parsed = schema.safeParse({ name: formString(form, "name"), query: formString(form, "query"), frequency: formString(form, "frequency") });
    if (!parsed.success) throw new Error("invalid");
    const db = await ensureDatabase();
    const searchId = crypto.randomUUID();
    const nextRun = new Date(Date.now() + (parsed.data.frequency === "daily" ? 86_400_000 : 604_800_000)).toISOString();
    await db.batch([
      db.prepare("INSERT INTO saved_searches (id, user_id, name, query_json) VALUES (?, ?, ?, ?)").bind(searchId, user.id, parsed.data.name, JSON.stringify({ q: parsed.data.query })),
      db.prepare("INSERT INTO job_alerts (id, saved_search_id, frequency, next_run_at) VALUES (?, ?, ?, ?)").bind(crypto.randomUUID(), searchId, parsed.data.frequency, nextRun),
    ]);
    await writeAuditLog({ request, actorUserId: user.id, action: "job_alert.created", targetType: "saved_search", targetId: searchId });
    return redirectResponse(request, "/dashboard/seeker/searches?created=1");
  } catch {
    return redirectError(request, "/dashboard/seeker/searches", "职位提醒暂时无法创建。");
  }
}
