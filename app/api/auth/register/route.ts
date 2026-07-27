import { registrationSchema } from "@/domain/auth";
import { ensureDatabase } from "@/db/bootstrap";
import { canShowLocalEmailAction, emailLayout, sendTransactionalEmail } from "@/lib/email";
import { writeAuditLog } from "@/lib/audit";
import {
  assertSameOrigin,
  enforceRateLimit,
  hashPassword,
  randomToken,
  RateLimitError,
  SecurityError,
  sha256,
  verifyBotChallenge,
} from "@/lib/security";
import { formString, redirectError, redirectResponse } from "@/lib/route";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "register", 5, 60);
    const form = await request.formData();
    const parsed = registrationSchema.safeParse({
      displayName: formString(form, "displayName"),
      email: formString(form, "email"),
      password: formString(form, "password"),
      role: formString(form, "role"),
      terms: formString(form, "terms"),
      turnstileToken: formString(form, "cf-turnstile-response") || undefined,
    });
    if (!parsed.success) {
      return redirectError(
        request,
        `/auth/register?role=${encodeURIComponent(formString(form, "role"))}`,
        parsed.error.issues[0]?.message ?? "请检查注册信息。",
      );
    }
    if (!(await verifyBotChallenge(parsed.data.turnstileToken))) {
      throw new SecurityError("机器人验证未通过，请重试。");
    }

    const db = await ensureDatabase();
    const existing = await db
      .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
      .bind(parsed.data.email)
      .first();
    if (existing) {
      return redirectError(request, "/auth/register", "该邮箱已注册，请直接登录或重置密码。");
    }

    const userId = crypto.randomUUID();
    const token = randomToken();
    const tokenHash = await sha256(token);
    const tokenId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60_000).toISOString();
    const passwordHash = await hashPassword(parsed.data.password);
    const inserts = [
      db
        .prepare(
          `INSERT INTO users (id, email, password_hash, role, status)
           VALUES (?, ?, ?, ?, 'pending')`,
        )
        .bind(userId, parsed.data.email, passwordHash, parsed.data.role),
      db
        .prepare(
          `INSERT INTO user_profiles (user_id, display_name)
           VALUES (?, ?)`,
        )
        .bind(userId, parsed.data.displayName),
      db
        .prepare(
          `INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at)
           VALUES (?, ?, 'verify_email', ?, ?)`,
        )
        .bind(tokenId, userId, tokenHash, expiresAt),
      db
        .prepare("INSERT INTO email_preferences (user_id) VALUES (?)")
        .bind(userId),
    ];
    if (parsed.data.role === "seeker") {
      inserts.push(
        db
          .prepare("INSERT INTO seeker_profiles (user_id, visibility) VALUES (?, 'applications_only')")
          .bind(userId),
      );
    }
    await db.batch(inserts);

    const actionUrl = new URL(`/auth/verify?token=${encodeURIComponent(token)}`, request.url).toString();
    await sendTransactionalEmail({
      userId,
      type: "verify_email",
      to: parsed.data.email,
      subject: "验证你的艺途邮箱",
      text: `请在 24 小时内验证邮箱：${actionUrl}`,
      html: emailLayout("验证邮箱", "完成验证后即可登录并继续建立职业资料。", actionUrl),
      actionUrl,
      idempotencyKey: `verify:${tokenId}`,
    });
    await writeAuditLog({
      request,
      actorUserId: userId,
      action: "user.registered",
      targetType: "user",
      targetId: userId,
      metadata: { role: parsed.data.role },
    });

    const target = new URL("/auth/check-email", request.url);
    target.searchParams.set("email", parsed.data.email);
    if (canShowLocalEmailAction()) target.searchParams.set("action", actionUrl);
    return redirectResponse(request, `${target.pathname}${target.search}`);
  } catch (error) {
    const message =
      error instanceof RateLimitError || error instanceof SecurityError
        ? error.message
        : "注册暂时无法完成，请稍后重试。";
    return redirectError(request, "/auth/register", message);
  }
}
