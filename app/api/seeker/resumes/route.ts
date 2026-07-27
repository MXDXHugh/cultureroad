import { env } from "cloudflare:workers";
import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import {
  assertSameOrigin,
  enforceRateLimit,
  hasPdfMagicBytes,
  validatePdfUpload,
} from "@/lib/security";

const metadataSchema = z.object({
  resumeId: z.string().uuid(),
  name: z.string().trim().min(2).max(100).optional(),
});

export async function POST(request: Request) {
  let uploadedKey: string | null = null;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "resume_manage", 20, 60);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    const operation = formString(form, "operation") || "upload";
    const db = await ensureDatabase();

    if (operation === "rename" || operation === "set_default" || operation === "delete") {
      const parsed = metadataSchema.safeParse({
        resumeId: formString(form, "resumeId"),
        name: formString(form, "name") || undefined,
      });
      if (!parsed.success || (operation === "rename" && !parsed.data.name)) {
        throw new Error("invalid_metadata");
      }
      const resume = await db
        .prepare(
          `SELECT id, storage_key AS storageKey, is_default AS isDefault
           FROM resumes WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
        )
        .bind(parsed.data.resumeId, user.id)
        .first<{ id: string; storageKey: string; isDefault: number }>();
      if (!resume) throw new Error("not_found");

      if (operation === "rename") {
        await db
          .prepare(
            `UPDATE resumes SET name = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND user_id = ?`,
          )
          .bind(parsed.data.name, resume.id, user.id)
          .run();
      }

      if (operation === "set_default") {
        await db.batch([
          db
            .prepare(
              `UPDATE resumes SET is_default = 0, updated_at = CURRENT_TIMESTAMP
               WHERE user_id = ? AND deleted_at IS NULL`,
            )
            .bind(user.id),
          db
            .prepare(
              `UPDATE resumes SET is_default = 1, updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
            )
            .bind(resume.id, user.id),
        ]);
      }

      if (operation === "delete") {
        if (formString(form, "confirm") !== "on") throw new Error("confirmation_required");
        const submittedUse = await db
          .prepare(
            `SELECT id FROM applications
             WHERE resume_id = ? AND status = 'submitted' LIMIT 1`,
          )
          .bind(resume.id)
          .first();
        if (submittedUse) throw new Error("resume_in_submitted_application");
        await db.batch([
          db
            .prepare(
              `UPDATE applications SET resume_id = NULL, updated_at = CURRENT_TIMESTAMP
               WHERE resume_id = ? AND seeker_user_id = ? AND status = 'draft'`,
            )
            .bind(resume.id, user.id),
          db
            .prepare(
              `UPDATE resumes SET deleted_at = CURRENT_TIMESTAMP, is_default = 0,
               updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`,
            )
            .bind(resume.id, user.id),
          db
            .prepare(
              `UPDATE resumes SET is_default = 1, updated_at = CURRENT_TIMESTAMP
               WHERE id = (
                 SELECT id FROM resumes
                 WHERE user_id = ? AND deleted_at IS NULL AND id <> ?
                 ORDER BY datetime(created_at) DESC LIMIT 1
               ) AND NOT EXISTS (
                 SELECT 1 FROM resumes
                 WHERE user_id = ? AND deleted_at IS NULL AND is_default = 1
               )`,
            )
            .bind(user.id, resume.id, user.id),
        ]);
        if (env.FILES) await env.FILES.delete(resume.storageKey);
      }

      await writeAuditLog({
        request,
        actorUserId: user.id,
        action: `resume.${operation}`,
        targetType: "resume",
        targetId: resume.id,
      });
      return redirectResponse(request, `/dashboard/seeker/resumes?updated=${operation}`);
    }

    if (operation !== "upload" && operation !== "replace") {
      throw new Error("invalid_operation");
    }
    const file = form.get("file");
    const name = formString(form, "name").trim().slice(0, 100);
    if (!name || !(file instanceof File)) throw new Error("missing_file");
    const safeName = validatePdfUpload(file);
    if (!(await hasPdfMagicBytes(file))) throw new Error("invalid_pdf_signature");
    if (!env.FILES) throw new Error("storage_unavailable");

    const replacing =
      operation === "replace"
        ? await db
            .prepare(
              `SELECT id, storage_key AS storageKey
               FROM resumes WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
            )
            .bind(formString(form, "resumeId"), user.id)
            .first<{ id: string; storageKey: string }>()
        : null;
    if (operation === "replace" && !replacing) throw new Error("not_found");
    if (replacing) {
      const submittedUse = await db
        .prepare(
          "SELECT id FROM applications WHERE resume_id = ? AND status = 'submitted' LIMIT 1",
        )
        .bind(replacing.id)
        .first();
      if (submittedUse) throw new Error("resume_in_submitted_application");
    }

    const resumeId = replacing?.id ?? crypto.randomUUID();
    uploadedKey = `resumes/${user.id}/${resumeId}-${crypto.randomUUID()}.pdf`;
    await env.FILES.put(uploadedKey, file.stream(), {
      httpMetadata: { contentType: "application/pdf" },
      customMetadata: { ownerId: user.id, originalName: safeName },
    });

    if (replacing) {
      await db
        .prepare(
          `UPDATE resumes SET name = ?, storage_key = ?, original_name = ?,
           mime_type = 'application/pdf', size_bytes = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND user_id = ?`,
        )
        .bind(name, uploadedKey, safeName, file.size, resumeId, user.id)
        .run();
      await env.FILES.delete(replacing.storageKey);
    } else {
      const makeDefault = formString(form, "isDefault") === "on";
      const existingDefault = await db
        .prepare(
          `SELECT id FROM resumes
           WHERE user_id = ? AND deleted_at IS NULL AND is_default = 1 LIMIT 1`,
        )
        .bind(user.id)
        .first();
      if (makeDefault) {
        await db
          .prepare(
            `UPDATE resumes SET is_default = 0, updated_at = CURRENT_TIMESTAMP
             WHERE user_id = ? AND deleted_at IS NULL`,
          )
          .bind(user.id)
          .run();
      }
      await db
        .prepare(
          `INSERT INTO resumes
           (id, user_id, name, storage_key, original_name, mime_type, size_bytes, is_default)
           VALUES (?, ?, ?, ?, ?, 'application/pdf', ?, ?)`,
        )
        .bind(
          resumeId,
          user.id,
          name,
          uploadedKey,
          safeName,
          file.size,
          makeDefault || !existingDefault ? 1 : 0,
        )
        .run();
    }

    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: replacing ? "resume.replaced" : "resume.uploaded",
      targetType: "resume",
      targetId: resumeId,
      metadata: { sizeBytes: file.size, mimeType: file.type },
    });
    return redirectResponse(
      request,
      `/dashboard/seeker/resumes?${replacing ? "updated=replace" : "uploaded=1"}&resume=${resumeId}`,
    );
  } catch (error) {
    if (uploadedKey && env.FILES) await env.FILES.delete(uploadedKey).catch(() => undefined);
    const message =
      error instanceof Error && error.message === "storage_unavailable"
        ? "私有存储尚未配置。"
        : error instanceof Error && error.message === "invalid_pdf_signature"
          ? "文件内容不是有效 PDF。"
          : error instanceof Error && error.message === "resume_in_submitted_application"
            ? "该简历已随正式申请提交；为保证申请材料完整，不能替换或删除。"
            : error instanceof Error && error.message.includes("PDF")
              ? error.message
              : "简历操作失败，请检查后重试。";
    return redirectError(request, "/dashboard/seeker/resumes", message);
  }
}
