import { ensureDatabase } from "@/db/bootstrap";
import { writeAuditLog } from "@/lib/audit";
import { sha256 } from "@/lib/security";
import { redirectError, redirectResponse } from "@/lib/route";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token || token.length < 20) {
    return redirectError(request, "/auth/sign-in", "验证链接无效。");
  }
  const db = await ensureDatabase();
  const record = await db
    .prepare(
      `SELECT id, user_id AS userId FROM auth_tokens
       WHERE token_hash = ? AND type = 'verify_email' AND used_at IS NULL
         AND datetime(expires_at) > datetime('now') LIMIT 1`,
    )
    .bind(await sha256(token))
    .first<{ id: string; userId: string }>();
  if (!record) return redirectError(request, "/auth/sign-in", "验证链接已失效或已使用。");
  await db.batch([
    db
      .prepare(
        `UPDATE users SET status = 'active', email_verified_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      )
      .bind(record.userId),
    db
      .prepare("UPDATE auth_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(record.id),
  ]);
  await writeAuditLog({
    request,
    actorUserId: record.userId,
    action: "user.email_verified",
    targetType: "user",
    targetId: record.userId,
  });
  return redirectResponse(request, "/auth/sign-in?verified=1");
}
