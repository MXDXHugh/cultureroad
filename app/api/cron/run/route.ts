import { ensureDatabase } from "@/db/bootstrap";
import { writeAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const db = await ensureDatabase();
  const expired = await db
    .prepare(
      `SELECT id FROM jobs WHERE status = 'published'
       AND datetime(application_deadline) <= datetime('now')`,
    )
    .all<{ id: string }>();
  const statements = expired.results.flatMap((job) => [
    db.prepare("UPDATE jobs SET status = 'expired', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'published'").bind(job.id),
    db.prepare(
      `INSERT INTO job_status_events
       (id, job_id, from_status, to_status, actor_user_id, reason)
       VALUES (?, ?, 'published', 'expired', NULL, 'application_deadline_passed')`,
    ).bind(crypto.randomUUID(), job.id),
  ]);
  if (statements.length) await db.batch(statements);

  const dueAlerts = await db
    .prepare(
      `SELECT a.id, a.frequency, s.user_id AS userId, s.name, s.query_json AS queryJson
       FROM job_alerts a JOIN saved_searches s ON s.id = a.saved_search_id
       WHERE a.is_active = 1 AND datetime(a.next_run_at) <= datetime('now')`,
    )
    .all<{ id: string; frequency: string; userId: string; name: string; queryJson: string }>();
  const periodKey = new Date().toISOString().slice(0, 10);
  for (const alert of dueAlerts.results) {
    const query = JSON.parse(alert.queryJson) as { q?: string };
    const idempotencyKey = `job-alert:${alert.id}:${periodKey}`;
    await db.batch([
      db
        .prepare(
          `INSERT OR IGNORE INTO notifications
           (id, user_id, type, title, body, action_url, idempotency_key)
           VALUES (?, ?, 'job_alert', ?, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          alert.userId,
          `职位提醒：${alert.name}`,
          "新的匹配职位可能已发布，请查看最新结果。",
          `/jobs?q=${encodeURIComponent(query.q ?? "")}`,
          idempotencyKey,
        ),
      db
        .prepare(
          `UPDATE job_alerts SET last_sent_at = CURRENT_TIMESTAMP,
           next_run_at = datetime('now', ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(alert.frequency === "daily" ? "+1 day" : "+7 days", alert.id),
    ]);
  }
  await writeAuditLog({
    request,
    actorType: "system",
    action: "cron.completed",
    targetType: "scheduled_job",
    metadata: { expiredJobs: expired.results.length, alertsProcessed: dueAlerts.results.length },
  });
  return Response.json({ ok: true, expiredJobs: expired.results.length, alertsProcessed: dueAlerts.results.length });
}
