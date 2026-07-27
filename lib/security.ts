import { ensureDatabase } from "@/db/bootstrap";
export { hashPassword, randomToken, sha256, verifyPassword } from "./crypto";
import { sha256 } from "./crypto";

export function jsonError(message: string, status = 400, details?: unknown) {
  return Response.json(
    {
      ok: false,
      error: {
        message,
        ...(process.env.NODE_ENV === "development" && details ? { details } : {}),
      },
    },
    { status },
  );
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const url = new URL(request.url);
  if (origin !== url.origin) {
    throw new SecurityError("跨站请求已被拒绝。");
  }
}

export class SecurityError extends Error {}

export function slugify(value: string) {
  const base = value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return base || `item-${crypto.randomUUID().slice(0, 8)}`;
}

export async function enforceRateLimit(
  request: Request,
  action: string,
  limit: number,
  windowMinutes: number,
) {
  const db = await ensureDatabase();
  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local";
  const key = await sha256(`${ip}:${request.headers.get("user-agent")?.slice(0, 80) ?? ""}`);
  const now = Date.now();
  const windowMs = windowMinutes * 60_000;
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs).toISOString();
  await db
    .prepare(
      `INSERT INTO rate_limits (key, action, window_start, count)
       VALUES (?, ?, ?, 1)
       ON CONFLICT(key, action, window_start)
       DO UPDATE SET count = count + 1, updated_at = CURRENT_TIMESTAMP`,
    )
    .bind(key, action, windowStart)
    .run();
  const row = await db
    .prepare(
      "SELECT count FROM rate_limits WHERE key = ? AND action = ? AND window_start = ?",
    )
    .bind(key, action, windowStart)
    .first<{ count: number }>();
  if (Number(row?.count ?? 0) > limit) {
    throw new RateLimitError("请求过于频繁，请稍后再试。");
  }
}

export class RateLimitError extends Error {}

export async function verifyBotChallenge(token?: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return process.env.CAPTCHA_REQUIRED !== "true";
  if (!token) return false;
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token }),
  });
  const result = (await response.json()) as { success?: boolean };
  return result.success === true;
}

export function validatePdfUpload(file: File) {
  const safeName = file.name.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120);
  const extension = safeName.toLowerCase().split(".").pop();
  if (file.type !== "application/pdf" || extension !== "pdf") {
    throw new SecurityError("仅支持 PDF 文件。");
  }
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new SecurityError("PDF 文件大小必须在 5 MB 以内。");
  }
  return safeName;
}

export async function hasPdfMagicBytes(file: File) {
  const prefix = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return new TextDecoder().decode(prefix) === "%PDF-";
}
