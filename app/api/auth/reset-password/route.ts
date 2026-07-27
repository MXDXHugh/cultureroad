import { resetPasswordSchema } from "@/domain/auth";
import { ensureDatabase } from "@/db/bootstrap";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit, hashPassword, sha256 } from "@/lib/security";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "reset_password", 8, 60);
    const form = await request.formData();
    const parsed = resetPasswordSchema.safeParse({
      token: formString(form, "token"),
      password: formString(form, "password"),
      confirmPassword: formString(form, "confirmPassword"),
    });
    if (!parsed.success) {
      return redirectError(
        request,
        `/auth/reset-password?token=${encodeURIComponent(formString(form, "token"))}`,
        parsed.error.issues[0]?.message ?? "请检查新密码。",
      );
    }
    const db = await ensureDatabase();
    const record = await db
      .prepare(
        `SELECT id, user_id AS userId FROM auth_tokens
         WHERE token_hash = ? AND type = 'reset_password' AND used_at IS NULL
           AND datetime(expires_at) > datetime('now') LIMIT 1`,
      )
      .bind(await sha256(parsed.data.token))
      .first<{ id: string; userId: string }>();
    if (!record) return redirectError(request, "/auth/forgot-password", "重置链接已失效或已使用。");
    const passwordHash = await hashPassword(parsed.data.password);
    await db.batch([
      db
        .prepare(
          `UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(passwordHash, record.userId),
      db
        .prepare(
          `UPDATE auth_tokens SET used_at = CURRENT_TIMESTAMP
           WHERE user_id = ? AND type = 'reset_password' AND used_at IS NULL`,
        )
        .bind(record.userId),
      db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(record.userId),
    ]);
    await writeAuditLog({
      request,
      actorUserId: record.userId,
      action: "user.password_reset_completed",
      targetType: "user",
      targetId: record.userId,
    });
    return redirectResponse(request, "/auth/sign-in?reset=1");
  } catch {
    return redirectError(request, "/auth/forgot-password", "密码重置暂时无法完成。");
  }
}
