import { ensureDatabase } from "@/db/bootstrap";

type EmailMessage = {
  userId: string;
  type: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  actionUrl?: string;
  idempotencyKey: string;
};

export async function sendTransactionalEmail(message: EmailMessage) {
  const db = await ensureDatabase();
  await db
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

  const endpoint = process.env.TRANSACTIONAL_EMAIL_ENDPOINT;
  const apiKey = process.env.TRANSACTIONAL_EMAIL_API_KEY;
  const deliveryMode =
    process.env.TRANSACTIONAL_EMAIL_MODE ??
    (process.env.NODE_ENV === "development" ? "local" : "provider");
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
      from: process.env.TRANSACTIONAL_EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
  });
  if (!response.ok) throw new Error("事务邮件发送失败。");
  return { delivery: "provider" as const };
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
