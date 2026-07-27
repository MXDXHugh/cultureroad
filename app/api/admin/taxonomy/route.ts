import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin } from "@/lib/security";
import { z } from "zod";

const updateSchema = z.object({
  nameZh: z.string().trim().min(2).max(100),
  nameEn: z.string().trim().min(2).max(140),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  sortOrder: z.coerce.number().int().min(0).max(10_000),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiUser(["admin"]);
    const form = await request.formData();
    const table = formString(form, "table");
    const id = formString(form, "id");
    if (!["disciplines", "job_functions"].includes(table) || !id) throw new Error("invalid");
    const db = await ensureDatabase();
    const operation = formString(form, "operation") || "toggle";
    let metadata: Record<string, string | number | boolean | null>;
    if (operation === "update") {
      const parsed = updateSchema.parse({
        nameZh: formString(form, "nameZh"),
        nameEn: formString(form, "nameEn"),
        slug: formString(form, "slug"),
        sortOrder: formString(form, "sortOrder"),
      });
      const statement =
        table === "disciplines"
          ? db.prepare("UPDATE disciplines SET name_zh = ?, name_en = ?, slug = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
          : db.prepare("UPDATE job_functions SET name_zh = ?, name_en = ?, slug = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
      await statement
        .bind(parsed.nameZh, parsed.nameEn, parsed.slug, parsed.sortOrder, id)
        .run();
      metadata = { operation, slug: parsed.slug, sortOrder: parsed.sortOrder };
    } else {
      const isActive = formString(form, "isActive") === "1" ? 1 : 0;
      const statement =
        table === "disciplines"
          ? db.prepare("UPDATE disciplines SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
          : db.prepare("UPDATE job_functions SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
      await statement.bind(isActive, id).run();
      metadata = { operation, isActive: Boolean(isActive) };
    }
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: "taxonomy.status_changed",
      targetType: table,
      targetId: id,
      metadata,
    });
    return redirectResponse(request, "/dashboard/admin#taxonomy");
  } catch {
    return redirectError(request, "/dashboard/admin", "分类状态暂时无法更新。");
  }
}
