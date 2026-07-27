import { ensureDatabase } from "@/db/bootstrap";
import { getEmailEnvironment } from "@/lib/env";

type EmailMessage = {
  userId?: string;
  type: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  actionUrl?: string;
  idempotencyKey: string;
  preference?: "application_updates" | "job_alerts" | "product_news";
};

export async function sendTransactionalEmail(message: EmailMessage) {
  const db = await ensureDatabase();
  let inserted = true;
  if (message.userId) {
    const result = await db
      .prepare(
        `INSERT OR IGNORE INTO notifications
         (id, user_id, type, title, body, action_url, idempotency_key)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        message.userId,
        message.type,
        message.subject,
        message.text.slice(0, 1000),
        message.actionUrl ?? null,
        message.idempotencyKey,
      )
      .run();
    inserted = Number(result.meta.changes ?? 0) > 0;
    if (!inserted) return { delivery: "deduplicated" as const };
    if (message.preference) {
      const preferences = await db
        .prepare(
          `SELECT application_updates AS applicationUpdates,
           job_alerts AS jobAlerts, product_news AS productNews,
           unsubscribed_all_at AS unsubscribedAllAt
           FROM email_preferences WHERE user_id = ? LIMIT 1`,
        )
        .bind(message.userId)
        .first<{
          applicationUpdates: number;
          jobAlerts: number;
          productNews: number;
          unsubscribedAllAt: string | null;
        }>();
      const allowed =
        !preferences?.unsubscribedAllAt &&
        (message.preference === "application_updates"
          ? preferences?.applicationUpdates !== 0
          : message.preference === "job_alerts"
            ? preferences?.jobAlerts !== 0
            : preferences?.productNews === 1);
      if (!allowed) return { delivery: "preference_suppressed" as const };
    }
  }

  const environment = getEmailEnvironment();
  const endpoint = environment.TRANSACTIONAL_EMAIL_ENDPOINT;
  const apiKey = environment.TRANSACTIONAL_EMAIL_API_KEY;
  const deliveryMode = environment.TRANSACTIONAL_EMAIL_MODE;
  if (deliveryMode === "local") {
    return { delivery: "local_outbox" as const };
  }
  if (!endpoint || !apiKey) {
    throw new Error("事务邮件服务尚未配置。");
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: environment.TRANSACTIONAL_EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
  });
  if (!response.ok) throw new Error("事务邮件发送失败。");
  return { delivery: "provider" as const };
}

export async function notifyUser(
  message: Omit<EmailMessage, "to"> & { userId: string },
) {
  const db = await ensureDatabase();
  const user = await db
    .prepare("SELECT email FROM users WHERE id = ? AND status = 'active' LIMIT 1")
    .bind(message.userId)
    .first<{ email: string }>();
  if (!user) return { delivery: "user_unavailable" as const };
  return sendTransactionalEmail({ ...message, to: user.email });
}

export function canShowLocalEmailAction() {
  return (
    process.env.NODE_ENV === "development" ||
    (process.env.TRANSACTIONAL_EMAIL_MODE === "local" &&
      process.env.SHOW_LOCAL_EMAIL_ACTIONS === "true")
  );
}

export function emailLayout(title: string, body: string, actionUrl?: string) {
  const action = actionUrl
    ? `<p><a href="${escapeHtml(actionUrl)}" style="background:#b53d2a;color:#fff;padding:12px 18px;text-decoration:none">${escapeHtml(title)}</a></p>`
    : "";
  return `<!doctype html><html lang="zh-CN"><body style="font-family:Arial,sans-serif;color:#20201d;line-height:1.6"><main style="max-width:600px;margin:auto;padding:32px"><p style="font-size:12px;letter-spacing:.1em">艺途 CULTUREPATH</p><h1>${escapeHtml(title)}</h1><p>${escapeHtml(body)}</p>${action}<hr><p style="font-size:12px;color:#666">你可以在通知偏好中管理非必要邮件。</p></main></body></html>`;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}
