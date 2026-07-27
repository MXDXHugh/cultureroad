import { env } from "cloudflare:workers";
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

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "resume_upload", 12, 60);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    const file = form.get("file");
    const name = formString(form, "name").trim().slice(0, 100);
    if (!name || !(file instanceof File)) throw new Error("missing_file");
    const safeName = validatePdfUpload(file);
    if (!(await hasPdfMagicBytes(file))) throw new Error("invalid_pdf_signature");
    if (!env.FILES) throw new Error("storage_unavailable");

    const resumeId = crypto.randomUUID();
    const storageKey = `resumes/${user.id}/${resumeId}.pdf`;
    await env.FILES.put(storageKey, file.stream(), {
      httpMetadata: { contentType: "application/pdf" },
      customMetadata: { ownerId: user.id, originalName: safeName },
    });
    const db = await ensureDatabase();
    const statements = [];
    if (formString(form, "isDefault") === "on") {
      statements.push(
        db
          .prepare("UPDATE resumes SET is_default = 0, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?")
          .bind(user.id),
      );
    }
    statements.push(
      db
        .prepare(
          `INSERT INTO resumes
           (id, user_id, name, storage_key, original_name, mime_type, size_bytes, is_default)
           VALUES (?, ?, ?, ?, ?, 'application/pdf', ?, ?)`,
        )
        .bind(
          resumeId,
          user.id,
          name,
          storageKey,
          safeName,
          file.size,
          formString(form, "isDefault") === "on" ? 1 : 0,
        ),
    );
    await db.batch(statements);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "resume.uploaded",
      targetType: "resume",
      targetId: resumeId,
      metadata: { sizeBytes: file.size, mimeType: file.type },
    });
    return redirectResponse(request, `/dashboard/seeker/resumes?uploaded=1&resume=${resumeId}`);
  } catch (error) {
    const message =
      error instanceof Error && error.message === "storage_unavailable"
        ? "私有存储尚未配置。"
        : error instanceof Error && error.message === "invalid_pdf_signature"
          ? "文件内容不是有效 PDF。"
          : error instanceof Error && error.message.includes("PDF")
            ? error.message
            : "简历上传失败，请检查文件后重试。";
    return redirectError(request, "/dashboard/seeker/resumes", message);
  }
}
