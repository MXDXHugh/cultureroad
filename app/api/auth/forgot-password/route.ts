import { forgotPasswordSchema } from "@/domain/auth";
import { ensureDatabase } from "@/db/bootstrap";
import { writeAuditLog } from "@/lib/audit";
import { canShowLocalEmailAction, emailLayout, sendTransactionalEmail } from "@/lib/email";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit, randomToken, RateLimitError, sha256 } from "@/lib/security";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "forgot_password", 5, 60);
    const form = await request.formData();
    const parsed = forgotPasswordSchema.safeParse({ email: formString(form, "email") });
    if (!parsed.success) return redirectError(request, "/auth/forgot-password", "请输入有效邮箱。");
    const db = await ensureDatabase();
    const user = await db
      .prepare("SELECT id, email FROM users WHERE email = ? AND status = 'active' LIMIT 1")
      .bind(parsed.data.email)
      .first<{ id: string; email: string }>();
    const target = new URL("/auth/forgot-password?sent=1", request.url);
    if (user) {
      const token = randomToken();
      const tokenId = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
      await db.batch([
        db
          .prepare(
            `UPDATE auth_tokens SET used_at = CURRENT_TIMESTAMP
             WHERE user_id = ? AND type = 'reset_password' AND used_at IS NULL`,
          )
          .bind(user.id),
        db
          .prepare(
            `INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at)
             VALUES (?, ?, 'reset_password', ?, ?)`,
          )
          .bind(tokenId, user.id, await sha256(token), expiresAt),
      ]);
      const actionUrl = new URL(`/auth/reset-password?token=${encodeURIComponent(token)}`, request.url).toString();
      await sendTransactionalEmail({
        userId: user.id,
        type: "reset_password",
        to: user.email,
        subject: "重置艺途密码",
        text: `请在 30 分钟内重置密码：${actionUrl}`,
        html: emailLayout("重置密码", "此链接将在 30 分钟后失效。", actionUrl),
        actionUrl,
        idempotencyKey: `reset:${tokenId}`,
      });
      await writeAuditLog({
        request,
        actorUserId: user.id,
        action: "user.password_reset_requested",
        targetType: "user",
        targetId: user.id,
      });
      if (canShowLocalEmailAction()) target.searchParams.set("action", actionUrl);
    }
    return redirectResponse(request, `${target.pathname}${target.search}`);
  } catch (error) {
    return redirectError(
      request,
      "/auth/forgot-password",
      error instanceof RateLimitError ? error.message : "暂时无法发送重置链接。",
    );
  }
}
