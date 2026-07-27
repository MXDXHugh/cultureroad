import { ensureDatabase } from "@/db/bootstrap";
import { writeAuditLog } from "@/lib/audit";
import { emailLayout, notifyUser } from "@/lib/email";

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

  const scheduledFeatures = await db
    .prepare(
      `SELECT id, job_id AS jobId FROM featured_placements
       WHERE status = 'scheduled' AND datetime(starts_at) <= datetime('now')
         AND datetime(ends_at) > datetime('now')`,
    )
    .all<{ id: string; jobId: string }>();
  for (const placement of scheduledFeatures.results) {
    await db.batch([
      db
        .prepare("UPDATE featured_placements SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'scheduled'")
        .bind(placement.id),
      db
        .prepare("UPDATE jobs SET featured = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'published'")
        .bind(placement.jobId),
    ]);
  }
  const endedFeatures = await db
    .prepare(
      `SELECT id, job_id AS jobId FROM featured_placements
       WHERE status IN ('active','scheduled') AND datetime(ends_at) <= datetime('now')`,
    )
    .all<{ id: string; jobId: string }>();
  for (const placement of endedFeatures.results) {
    await db.batch([
      db
        .prepare("UPDATE featured_placements SET status = 'ended', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status IN ('active','scheduled')")
        .bind(placement.id),
      db
        .prepare(
          `UPDATE jobs SET featured = 0, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND NOT EXISTS (
             SELECT 1 FROM featured_placements fp
             WHERE fp.job_id = jobs.id AND fp.status = 'active'
               AND datetime(fp.starts_at) <= datetime('now')
               AND datetime(fp.ends_at) > datetime('now')
           )`,
        )
        .bind(placement.jobId),
    ]);
  }

  const dueAlerts = await db
    .prepare(
      `SELECT a.id, a.frequency, a.next_run_at AS nextRunAt,
       s.user_id AS userId, s.name, s.query_json AS queryJson
       FROM job_alerts a JOIN saved_searches s ON s.id = a.saved_search_id
       WHERE a.is_active = 1 AND datetime(a.next_run_at) <= datetime('now')`,
    )
    .all<{ id: string; frequency: string; nextRunAt: string; userId: string; name: string; queryJson: string }>();
  for (const alert of dueAlerts.results) {
    const query = safeQuery(alert.queryJson);
    const actionPath = `/jobs?${new URLSearchParams(query)}`;
    const actionUrl = new URL(actionPath, request.url).toString();
    const subject = `职位提醒：${alert.name}`;
    const body = "新的匹配职位可能已发布，请查看最新结果。";
    await notifyUser({
      userId: alert.userId,
      type: "job_alert",
      subject,
      text: `${body}\n${actionUrl}`,
      html: emailLayout(subject, body, actionUrl),
      actionUrl: actionPath,
      idempotencyKey: `job-alert:${alert.id}:${alert.nextRunAt}`,
      preference: "job_alerts",
    });
    await db
      .prepare(
        `UPDATE job_alerts SET last_sent_at = CURRENT_TIMESTAMP,
         next_run_at = datetime('now', ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      )
      .bind(alert.frequency === "daily" ? "+1 day" : "+7 days", alert.id)
      .run();
  }

  const closingJobs = await db
    .prepare(
      `SELECT j.id, j.title, j.application_deadline AS deadline,
       j.created_by_user_id AS userId
       FROM jobs j WHERE j.status = 'published'
         AND datetime(j.application_deadline) > datetime('now')
         AND datetime(j.application_deadline) <= datetime('now', '+3 days')`,
    )
    .all<{ id: string; title: string; deadline: string; userId: string }>();
  for (const job of closingJobs.results) {
    const actionPath = `/dashboard/recruiter/jobs/${job.id}/preview`;
    const actionUrl = new URL(actionPath, request.url).toString();
    const subject = `职位即将截止：${job.title}`;
    const body = `申请截止时间为 ${job.deadline}，请确认招聘进度与职位状态。`;
    await notifyUser({
      userId: job.userId,
      type: "job_deadline",
      subject,
      text: `${body}\n${actionUrl}`,
      html: emailLayout(subject, body, actionUrl),
      actionUrl: actionPath,
      idempotencyKey: `job-deadline:${job.id}:${job.deadline}`,
    });
  }
  await writeAuditLog({
    request,
    actorType: "system",
    action: "cron.completed",
    targetType: "scheduled_job",
    metadata: {
      expiredJobs: expired.results.length,
      alertsProcessed: dueAlerts.results.length,
      deadlineReminders: closingJobs.results.length,
      featuredActivated: scheduledFeatures.results.length,
      featuredEnded: endedFeatures.results.length,
    },
  });
  return Response.json({
    ok: true,
    expiredJobs: expired.results.length,
    alertsProcessed: dueAlerts.results.length,
    deadlineReminders: closingJobs.results.length,
    featuredActivated: scheduledFeatures.results.length,
    featuredEnded: endedFeatures.results.length,
  });
}

function safeQuery(value: string) {
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
  } catch {
    return {};
  }
}
