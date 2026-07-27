import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  assertSameOrigin(request);
  const user = await requireApiUser(["seeker"]);
  const form = await request.formData();
  const values = ["applicationUpdates", "jobAlerts", "productNews"].map((key) => formString(form, key) === "on" ? 1 : 0);
  const db = await ensureDatabase();
  await db.prepare(
    `UPDATE email_preferences SET application_updates = ?, job_alerts = ?, product_news = ?,
     updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
  ).bind(...values, user.id).run();
  await writeAuditLog({ request, actorUserId: user.id, action: "email_preferences.updated", targetType: "user", targetId: user.id });
  return redirectResponse(request, "/dashboard/seeker/privacy?saved=1");
}
