import { ensureDatabase } from "@/db/bootstrap";
import { createSession, destroySession } from "@/lib/auth";
import { formString, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (
    process.env.NODE_ENV !== "development" ||
    !["localhost", "127.0.0.1"].includes(url.hostname)
  ) {
    return new Response("Not found", { status: 404 });
  }
  assertSameOrigin(request);
  const form = await request.formData();
  const role = formString(form, "role");
  if (!["seeker", "recruiter", "admin"].includes(role)) return new Response("Invalid role", { status: 400 });
  const id = `dev-${role}`;
  const email = `${role}.demo@culturepath.local`;
  const displayName = role === "seeker" ? "林澈（Demo）" : role === "recruiter" ? "顾行（Demo）" : "平台审核员（Demo）";
  const db = await ensureDatabase();
  const statements = [
    db
      .prepare(
        `INSERT OR IGNORE INTO users (id, email, role, status, email_verified_at)
         VALUES (?, ?, ?, 'active', CURRENT_TIMESTAMP)`,
      )
      .bind(id, email, role),
    db
      .prepare(
        `INSERT OR IGNORE INTO user_profiles (user_id, display_name)
         VALUES (?, ?)`,
      )
      .bind(id, displayName),
    db.prepare("INSERT OR IGNORE INTO email_preferences (user_id) VALUES (?)").bind(id),
  ];
  if (role === "seeker") {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO seeker_profiles
           (user_id, professional_title, country, city, bio, visibility)
           VALUES (?, '文化项目协调员', '中国', '上海',
           '用于本地验收的 Demo 求职者职业档案，不代表真实个人。',
           'applications_only')`,
        )
        .bind(id),
    );
  }
  await db.batch(statements);
  await destroySession();
  await createSession(id, request);
  return redirectResponse(request, `/dashboard/${role}`);
}
