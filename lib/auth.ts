import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ensureDatabase } from "@/db/bootstrap";
import { canReadPrivateSeekerAsset } from "@/domain/permissions";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { randomToken, sha256 } from "./security";

const SESSION_COOKIE = "culturepath_session";
const SESSION_DAYS = 14;

export type AppUser = {
  id: string;
  email: string;
  role: "seeker" | "recruiter" | "admin";
  status: string;
  emailVerifiedAt: string | null;
  displayName: string;
};

export async function createSession(userId: string, request?: Request) {
  const db = await ensureDatabase();
  const token = randomToken();
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString();
  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(
      crypto.randomUUID(),
      userId,
      tokenHash,
      expiresAt,
      request?.headers.get("user-agent")?.slice(0, 250) ?? null,
    )
    .run();
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await ensureDatabase();
    await db
      .prepare("DELETE FROM sessions WHERE token_hash = ?")
      .bind(await sha256(token))
      .run();
  }
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return getAllowlistedPlatformAdmin();
  const db = await ensureDatabase();
  const user = await db
    .prepare(
      `SELECT u.id, u.email, u.role, u.status, u.email_verified_at AS emailVerifiedAt,
              COALESCE(p.display_name, u.email) AS displayName
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE s.token_hash = ?
         AND datetime(s.expires_at) > datetime('now')
         AND u.status = 'active'
       LIMIT 1`,
    )
    .bind(await sha256(token))
    .first<AppUser>();
  return user ?? null;
}

async function getAllowlistedPlatformAdmin(): Promise<AppUser | null> {
  const platformUser = await getChatGPTUser();
  if (!platformUser) return null;
  const allowlist = (process.env.ADMIN_EMAIL_ALLOWLIST ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  if (!allowlist.includes(platformUser.email.toLowerCase())) return null;
  const db = await ensureDatabase();
  const id = `platform-admin-${await sha256(platformUser.email.toLowerCase())}`;
  await db.batch([
    db
      .prepare(
        `INSERT INTO users (id, email, role, status, email_verified_at)
         VALUES (?, ?, 'admin', 'active', CURRENT_TIMESTAMP)
         ON CONFLICT(email) DO UPDATE SET role = 'admin', status = 'active',
         email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP),
         updated_at = CURRENT_TIMESTAMP`,
      )
      .bind(id, platformUser.email.toLowerCase()),
    db
      .prepare(
        `INSERT OR IGNORE INTO user_profiles (user_id, display_name)
         SELECT id, ? FROM users WHERE email = ?`,
      )
      .bind(platformUser.displayName, platformUser.email.toLowerCase()),
  ]);
  return db
    .prepare(
      `SELECT u.id, u.email, u.role, u.status, u.email_verified_at AS emailVerifiedAt,
       COALESCE(p.display_name, u.email) AS displayName
       FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.email = ? AND u.role = 'admin' AND u.status = 'active' LIMIT 1`,
    )
    .bind(platformUser.email.toLowerCase())
    .first<AppUser>();
}

export async function requireUser(
  returnTo: string,
  roles?: AppUser["role"][],
): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/auth/sign-in?returnTo=${encodeURIComponent(safeReturnTo(returnTo))}`);
  if (roles && !roles.includes(user.role)) redirect("/forbidden");
  return user;
}

export async function requireApiUser(roles?: AppUser["role"][]) {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError("请先登录。", 401);
  if (roles && !roles.includes(user.role)) {
    throw new AuthorizationError("你没有执行此操作的权限。", 403);
  }
  return user;
}

export async function requireOrganizationRole(
  userId: string,
  organizationId: string,
  roles: Array<"owner" | "admin" | "recruiter" | "viewer">,
) {
  const db = await ensureDatabase();
  const membership = await db
    .prepare(
      `SELECT id, role FROM organization_members
       WHERE user_id = ? AND organization_id = ? AND accepted_at IS NOT NULL LIMIT 1`,
    )
    .bind(userId, organizationId)
    .first<{ id: string; role: "owner" | "admin" | "recruiter" | "viewer" }>();
  if (!membership || !roles.includes(membership.role)) {
    throw new AuthorizationError("你没有访问该组织数据的权限。", 403);
  }
  return membership;
}

export async function canAccessResume(user: AppUser, resumeId: string) {
  const db = await ensureDatabase();
  const own = await db
    .prepare("SELECT id FROM resumes WHERE id = ? AND user_id = ? AND deleted_at IS NULL")
    .bind(resumeId, user.id)
    .first();
  const authorized =
    user.role === "recruiter"
      ? await db
          .prepare(
            `SELECT a.id
             FROM applications a
             JOIN jobs j ON j.id = a.job_id
             JOIN organization_members m ON m.organization_id = j.organization_id
             WHERE a.resume_id = ? AND a.status = 'submitted'
               AND m.user_id = ? AND m.accepted_at IS NOT NULL
             LIMIT 1`,
          )
          .bind(resumeId, user.id)
          .first()
      : null;
  const openProfile =
    user.role === "recruiter"
      ? await db
          .prepare(
            `SELECT r.id
             FROM resumes r
             JOIN seeker_profiles s ON s.user_id = r.user_id
             WHERE r.id = ? AND s.visibility = 'verified_recruiters'
               AND EXISTS (
                 SELECT 1 FROM organization_members m
                 JOIN organizations o ON o.id = m.organization_id
                 WHERE m.user_id = ? AND m.accepted_at IS NOT NULL
                   AND o.verification_status = 'verified' AND o.deleted_at IS NULL
               )
             LIMIT 1`,
          )
          .bind(resumeId, user.id)
          .first()
      : null;
  return canReadPrivateSeekerAsset({
    requesterRole: user.role,
    isOwner: Boolean(own),
    hasSubmittedApplication: Boolean(authorized),
    profileOpenToVerifiedRecruiter: Boolean(openProfile),
  });
}

export class AuthorizationError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function safeReturnTo(value: string) {
  if (!value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  try {
    const url = new URL(value, "https://culturepath.local");
    return `${url.pathname}${url.search}`;
  } catch {
    return "/dashboard";
  }
}
