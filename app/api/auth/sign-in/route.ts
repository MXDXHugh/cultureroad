import { signInSchema } from "@/domain/auth";
import { ensureDatabase } from "@/db/bootstrap";
import { createSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  assertSameOrigin,
  enforceRateLimit,
  hashPassword,
  RateLimitError,
  verifyPassword,
} from "@/lib/security";
import { formString, redirectError, redirectResponse, safeReturnPath } from "@/lib/route";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "sign_in", 10, 15);
    const form = await request.formData();
    const parsed = signInSchema.safeParse({
      email: formString(form, "email"),
      password: formString(form, "password"),
      returnTo: formString(form, "returnTo"),
    });
    if (!parsed.success) {
      return redirectError(request, "/auth/sign-in", "邮箱或密码格式不正确。");
    }
    const db = await ensureDatabase();
    const user = await db
      .prepare(
        `SELECT id, email, password_hash AS passwordHash, role, status, email_verified_at AS emailVerifiedAt
         FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1`,
      )
      .bind(parsed.data.email)
      .first<{
        id: string;
        email: string;
        passwordHash: string | null;
        role: string;
        status: string;
        emailVerifiedAt: string | null;
      }>();
    const dummyHash = user?.passwordHash ?? (await hashPassword("Invalid-password-value-2026"));
    const valid = await verifyPassword(parsed.data.password, dummyHash);
    if (!user || !valid) {
      return redirectError(request, "/auth/sign-in", "邮箱或密码不正确。");
    }
    if (!user.emailVerifiedAt || user.status === "pending") {
      return redirectError(request, "/auth/sign-in", "请先完成邮箱验证。");
    }
    if (user.status !== "active") {
      return redirectError(request, "/auth/sign-in", "该账户目前无法登录，请联系支持团队。");
    }
    await createSession(user.id, request);
    await db
      .prepare("UPDATE users SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(user.id)
      .run();
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "user.signed_in",
      targetType: "user",
      targetId: user.id,
    });
    return redirectResponse(request, safeReturnPath(parsed.data.returnTo));
  } catch (error) {
    return redirectError(
      request,
      "/auth/sign-in",
      error instanceof RateLimitError ? error.message : "登录暂时无法完成，请稍后重试。",
    );
  }
}
