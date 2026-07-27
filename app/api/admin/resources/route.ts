import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, slugify } from "@/lib/security";

const schema = z.object({
  titleZh: z.string().trim().min(4).max(160),
  titleEn: z.string().trim().min(4).max(160),
  excerptZh: z.string().trim().min(20).max(500),
  excerptEn: z.string().trim().min(20).max(500),
  bodyZh: z.string().trim().min(80).max(20_000),
  bodyEn: z.string().trim().min(80).max(20_000),
  authorName: z.string().trim().min(2).max(100),
  status: z.enum(["draft", "published"]),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiUser(["admin"]);
    const form = await request.formData();
    const parsed = schema.safeParse(
      Object.fromEntries(
        ["titleZh", "titleEn", "excerptZh", "excerptEn", "bodyZh", "bodyEn", "authorName", "status"]
          .map((key) => [key, formString(form, key)]),
      ),
    );
    if (!parsed.success) throw new Error("invalid");
    const db = await ensureDatabase();
    const id = crypto.randomUUID();
    const slug = `${slugify(parsed.data.titleEn)}-${id.slice(0, 6)}`;
    await db
      .prepare(
        `INSERT INTO resources
         (id, slug, title_zh, title_en, excerpt_zh, excerpt_en, body_zh, body_en,
          author_name, status, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        slug,
        parsed.data.titleZh,
        parsed.data.titleEn,
        parsed.data.excerptZh,
        parsed.data.excerptEn,
        parsed.data.bodyZh,
        parsed.data.bodyEn,
        parsed.data.authorName,
        parsed.data.status,
        parsed.data.status === "published" ? new Date().toISOString() : null,
      )
      .run();
    await writeAuditLog({
      request,
      actorUserId: admin.id,
      action: "resource.created",
      targetType: "resource",
      targetId: id,
      metadata: { status: parsed.data.status },
    });
    return redirectResponse(request, "/dashboard/admin?resourceCreated=1#content");
  } catch {
    return redirectError(request, "/dashboard/admin#content", "职业资源内容未保存。");
  }
}
