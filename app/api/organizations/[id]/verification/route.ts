import { env } from "cloudflare:workers";
import {
  canTransitionOrganizationVerification,
  type OrganizationVerificationStatus,
  verificationRequestSchema,
} from "@/domain/organizations";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import {
  assertSameOrigin,
  enforceRateLimit,
  hasPdfMagicBytes,
  validatePdfUpload,
} from "@/lib/security";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: organizationId } = await context.params;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "organization_verify", 6, 60);
    const user = await requireApiUser(["recruiter"]);
    await requireOrganizationRole(user.id, organizationId, ["owner", "admin"]);
    const form = await request.formData();
    const parsed = verificationRequestSchema.safeParse({
      organizationId: formString(form, "organizationId"),
      registrationInfo: formString(form, "registrationInfo"),
      declaration: formString(form, "declaration"),
    });
    if (!parsed.success || parsed.data.organizationId !== organizationId) {
      return redirectError(
        request,
        `/dashboard/recruiter/organization/verify?organization=${organizationId}`,
        parsed.success ? "组织标识不匹配。" : parsed.error.issues[0]?.message ?? "请检查验证资料。",
      );
    }
    const db = await ensureDatabase();
    const [pending, organization] = await Promise.all([
      db
      .prepare(
        `SELECT id FROM organization_verification_requests
         WHERE organization_id = ? AND status = 'pending' LIMIT 1`,
      )
      .bind(organizationId)
      .first(),
      db
        .prepare(
          `SELECT verification_status AS verificationStatus
           FROM organizations WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
        )
        .bind(organizationId)
        .first<{ verificationStatus: OrganizationVerificationStatus }>(),
    ]);
    if (pending) throw new Error("already_pending");
    if (
      !organization ||
      !canTransitionOrganizationVerification(organization.verificationStatus, "pending")
    ) {
      throw new Error("illegal_transition");
    }
    const requestId = crypto.randomUUID();
    const moderationId = crypto.randomUUID();
    const statements = [
      db
        .prepare(
          `INSERT INTO organization_verification_requests
           (id, organization_id, submitted_by_user_id, status, registration_info)
           VALUES (?, ?, ?, 'pending', ?)`,
        )
        .bind(requestId, organizationId, user.id, parsed.data.registrationInfo),
      db
        .prepare(
          `UPDATE organizations SET verification_status = 'pending',
           updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        )
        .bind(organizationId),
      db
        .prepare(
          `INSERT INTO moderation_cases
           (id, target_type, target_id, status, risk_flags_json, opened_by_user_id)
           VALUES (?, 'organization', ?, 'open', '[]', ?)`,
        )
        .bind(moderationId, organizationId, user.id),
    ];
    const document = form.get("document");
    if (document instanceof File && document.size > 0) {
      const safeName = validatePdfUpload(document);
      if (!(await hasPdfMagicBytes(document))) throw new Error("invalid_pdf_signature");
      if (!env.FILES) throw new Error("storage_unavailable");
      const documentId = crypto.randomUUID();
      const storageKey = `verification/${organizationId}/${documentId}.pdf`;
      await env.FILES.put(storageKey, document.stream(), {
        httpMetadata: { contentType: "application/pdf" },
        customMetadata: { organizationId, requestId },
      });
      statements.push(
        db
          .prepare(
            `INSERT INTO organization_verification_documents
             (id, request_id, storage_key, original_name, mime_type, size_bytes, uploaded_by_user_id)
             VALUES (?, ?, ?, ?, 'application/pdf', ?, ?)`,
          )
          .bind(documentId, requestId, storageKey, safeName, document.size, user.id),
      );
    }
    await db.batch(statements);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "organization.verification_submitted",
      targetType: "organization",
      targetId: organizationId,
      organizationId,
    });
    return redirectResponse(
      request,
      `/dashboard/recruiter/organization/verify?organization=${organizationId}&submitted=1`,
    );
  } catch (error) {
    const message =
      error instanceof Error && error.message === "already_pending"
        ? "该组织已有待审核的验证申请。"
        : error instanceof Error && error.message === "storage_unavailable"
          ? "私有验证文件存储尚未配置。"
          : "验证申请暂时无法提交。";
    return redirectError(
      request,
      `/dashboard/recruiter/organization/verify?organization=${organizationId}`,
      message,
    );
  }
}
