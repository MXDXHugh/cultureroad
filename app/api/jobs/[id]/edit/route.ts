import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { sanitizePlainText } from "@/domain/jobs";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security";

const editSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    functionId: z.string().min(1),
    employmentType: z.enum(["full_time", "part_time", "fixed_term", "contract", "temporary", "seasonal", "freelance", "paid_internship"]),
    experienceLevel: z.enum(["entry", "junior", "mid", "senior", "manager", "director"]),
    country: z.string().trim().min(2).max(80),
    city: z.string().trim().max(80),
    workMode: z.enum(["onsite", "hybrid", "remote"]),
    salaryMin: z.coerce.number().positive(),
    salaryMax: z.coerce.number().positive(),
    currency: z.string().trim().length(3),
    payPeriod: z.enum(["hour", "month", "year", "project"]),
    applicationDeadline: z.string().min(10),
    summary: z.string().trim().min(40).max(1200),
    responsibilities: z.string().trim().min(40).max(6000),
    requirements: z.string().trim().min(20).max(6000),
    preferredQualifications: z.string().trim().max(4000),
    benefits: z.string().trim().max(3000),
    hiringProcess: z.string().trim().max(3000),
    accessibilitySupport: z.string().trim().max(3000),
    ediStatement: z.string().trim().max(3000),
  })
  .superRefine((value, context) => {
    if (value.salaryMin > value.salaryMax) {
      context.addIssue({ code: "custom", path: ["salaryMax"], message: "薪酬上限不得低于下限。" });
    }
    const deadline = new Date(value.applicationDeadline);
    if (Number.isNaN(deadline.getTime()) || deadline.getTime() <= Date.now()) {
      context.addIssue({ code: "custom", path: ["applicationDeadline"], message: "截止时间必须晚于当前时间。" });
    }
  });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const returnTo = `/dashboard/recruiter/jobs/${id}/edit`;
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "job_edit", 30, 60);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    const parsed = editSchema.safeParse({
      title: formString(form, "title"),
      functionId: formString(form, "functionId"),
      employmentType: formString(form, "employmentType"),
      experienceLevel: formString(form, "experienceLevel"),
      country: formString(form, "country"),
      city: formString(form, "city"),
      workMode: formString(form, "workMode"),
      salaryMin: formString(form, "salaryMin"),
      salaryMax: formString(form, "salaryMax"),
      currency: formString(form, "currency"),
      payPeriod: formString(form, "payPeriod"),
      applicationDeadline: formString(form, "applicationDeadline"),
      summary: formString(form, "summary"),
      responsibilities: formString(form, "responsibilities"),
      requirements: formString(form, "requirements"),
      preferredQualifications: formString(form, "preferredQualifications"),
      benefits: formString(form, "benefits"),
      hiringProcess: formString(form, "hiringProcess"),
      accessibilitySupport: formString(form, "accessibilitySupport"),
      ediStatement: formString(form, "ediStatement"),
    });
    if (!parsed.success) {
      return redirectError(
        request,
        returnTo,
        parsed.error.issues[0]?.message ?? "请检查职位信息。",
      );
    }
    const db = await ensureDatabase();
    const job = await db
      .prepare(
        `SELECT organization_id AS organizationId, status
         FROM jobs WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      )
      .bind(id)
      .first<{ organizationId: string; status: string }>();
    if (!job || !["draft", "changes_requested", "rejected"].includes(job.status)) {
      throw new Error("not_editable");
    }
    await requireOrganizationRole(user.id, job.organizationId, ["owner", "admin", "recruiter"]);
    const input = parsed.data;
    await db
      .prepare(
        `UPDATE jobs SET title = ?, function_id = ?, employment_type = ?,
         experience_level = ?, country = ?, city = ?, work_mode = ?,
         salary_min = ?, salary_max = ?, currency = ?, pay_period = ?,
         application_deadline = ?, summary = ?, responsibilities = ?,
         requirements = ?, preferred_qualifications = ?, benefits = ?,
         hiring_process = ?, accessibility_support = ?, edi_statement = ?,
         updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      )
      .bind(
        sanitizePlainText(input.title),
        input.functionId,
        input.employmentType,
        input.experienceLevel,
        input.country,
        input.city || null,
        input.workMode,
        input.salaryMin,
        input.salaryMax,
        input.currency.toUpperCase(),
        input.payPeriod,
        new Date(input.applicationDeadline).toISOString(),
        sanitizePlainText(input.summary),
        sanitizePlainText(input.responsibilities),
        sanitizePlainText(input.requirements),
        sanitizePlainText(input.preferredQualifications),
        sanitizePlainText(input.benefits),
        sanitizePlainText(input.hiringProcess),
        sanitizePlainText(input.accessibilitySupport),
        sanitizePlainText(input.ediStatement),
        id,
      )
      .run();
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "job.draft_updated",
      targetType: "job",
      targetId: id,
      organizationId: job.organizationId,
    });
    return redirectResponse(request, `/dashboard/recruiter/jobs/${id}/preview?updated=1`);
  } catch {
    return redirectError(request, returnTo, "职位仅能在草稿、修改要求或拒绝状态下编辑。");
  }
}
