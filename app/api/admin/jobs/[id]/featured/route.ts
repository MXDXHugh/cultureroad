import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";

const schema = z
  .object({
    action: z.enum(["enable", "disable"]),
    startsAt: z.string().optional().default(""),
    endsAt: z.string().optional().default(""),
  })
  .superRefine((value, context) => {
    if (value.action === "enable") {
      const start = new Date(value.startsAt);
      const end = new Date(value.endsAt);
      if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        end.getTime() <= start.getTime()
      ) {
        context.addIssue({ code: "custom", path: ["endsAt"], message: "精选结束时间必须晚于开始时间。" });
      }
    }
  });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    assertSameOrigin(request);
    const admin = await requireApiUser(["admin"]);
    const form = await request.formData();
    const parsed = schema.safeParse({
      action: formString(form, "action"),
      startsAt: formString(form, "startsAt"),
      endsAt: formString(form, "endsAt"),
    });
    if (!parsed.success) throw new Error("invalid");
    const db = await ensureDatabase();
    const job = await db
      .prepare("SELECT id, status, organization_id AS organizationId FROM jobs WHERE id = ? LIMIT 1")
      .bind(id)
      .first<{ id: string; status: string; organizationId: string }>();
    if (!job || (parsed.data.action === "enable" && job.status !== "published")) {
      throw new Error("not_available");
    }
    if (parsed.data.action === "enable") {
      await db.batch([
        db
          .prepare(
            `UPDATE featured_placements SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
             WHERE job_id = ? AND status IN ('scheduled','active')`,
          )
          .bind(id),
        db
          .prepare(
            `INSERT INTO featured_placements
             (id, job_id, starts_at, ends_at, status)
             VALUES (?, ?, ?, ?, ?)`,
          )
          .bind(
            crypto.randomUUID(),
            id,
            new Date(parsed.data.startsAt).toISOString(),
            new Date(parsed.data.endsAt).toISOString(),
            new Date(parsed.data.startsAt).getTime() > Date.now() ? "scheduled" : "active",
          ),
        db
          .prepare("UPDATE jobs SET featured = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
          .bind(new Date(parsed.data.startsAt).getTime() > Date.now() ? 0 : 1, id),
      ]);
    } else {
      await db.batch([
        db
          .prepare(
            `UPDATE featured_placements SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
             WHERE job_id = ? AND status IN ('scheduled','active')`,
          )
          .bind(id),
        db.prepare("UPDATE jobs SET featured = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(id),
      ]);
    }
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: `featured_placement.${parsed.data.action}`,
      targetType: "job",
      targetId: id,
      organizationId: job.organizationId,
    });
    return redirectResponse(request, `/dashboard/admin?q=${encodeURIComponent(id)}#search`);
  } catch {
    return redirectError(request, "/dashboard/admin#search", "精选职位设置未保存。");
  }
}
