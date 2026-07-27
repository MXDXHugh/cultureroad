import { evaluateJobEligibility, jobDraftSchema, sanitizePlainText } from "@/domain/jobs";
import { isCulturalFunctionForNonCulturalOrganization } from "@/domain/catalog";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit, slugify } from "@/lib/security";

const sensitiveQuestionPattern =
  /(婚姻|婚育|生育|宗教|民族|身体照片|全身照|marital|pregnan|religion|ethnicity|body photo)/i;

export async function POST(request: Request) {
  let organizationId = "";
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "job_create", 12, 60);
    const user = await requireApiUser(["recruiter"]);
    const form = await request.formData();
    organizationId = formString(form, "organizationId");
    const parsed = jobDraftSchema.safeParse({
      organizationId,
      title: formString(form, "title"),
      functionId: formString(form, "functionId"),
      employmentType: formString(form, "employmentType"),
      experienceLevel: formString(form, "experienceLevel"),
      vacancyCount: formString(form, "vacancyCount"),
      country: formString(form, "country"),
      city: formString(form, "city"),
      address: formString(form, "address"),
      isAddressPublic: formString(form, "isAddressPublic") === "on",
      workMode: formString(form, "workMode"),
      remoteRegions: formString(form, "remoteRegions"),
      weeklyHours: formString(form, "weeklyHours"),
      salaryMin: formString(form, "salaryMin"),
      salaryMax: formString(form, "salaryMax"),
      currency: formString(form, "currency"),
      payPeriod: formString(form, "payPeriod"),
      benefits: formString(form, "benefits"),
      contractStartDate: formString(form, "contractStartDate"),
      contractEndDate: formString(form, "contractEndDate"),
      expectedStartDate: formString(form, "expectedStartDate"),
      applicationDeadline: formString(form, "applicationDeadline"),
      summary: formString(form, "summary"),
      responsibilities: formString(form, "responsibilities"),
      requirements: formString(form, "requirements"),
      preferredQualifications: formString(form, "preferredQualifications"),
      skills: toList(formString(form, "skills")),
      applicationMethod: formString(form, "applicationMethod"),
      externalApplicationUrl: formString(form, "externalApplicationUrl"),
      applicationEmail: formString(form, "applicationEmail"),
      contactName: formString(form, "contactName"),
      isContactPublic: formString(form, "isContactPublic") === "on",
      hiringProcess: formString(form, "hiringProcess"),
      visaSupport: formString(form, "visaSupport") === "on",
      accessibilitySupport: formString(form, "accessibilitySupport"),
      ediStatement: formString(form, "ediStatement"),
      screeningQuestions: formString(form, "screeningQuestions"),
      saveAction: formString(form, "saveAction"),
    });
    if (!parsed.success) {
      return redirectError(request, "/dashboard/recruiter/jobs/new", parsed.error.issues[0]?.message ?? "请检查职位信息。");
    }
    const input = parsed.data;
    await requireOrganizationRole(user.id, organizationId, ["owner", "admin", "recruiter"]);
    const db = await ensureDatabase();
    const organization = await db
      .prepare(
        `SELECT id, is_cultural_sector AS isCultural, verification_status AS verificationStatus
         FROM organizations WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      )
      .bind(organizationId)
      .first<{ id: string; isCultural: number; verificationStatus: string }>();
    if (!organization) throw new Error("organization_missing");
    if (input.saveAction === "submit" && organization.verificationStatus !== "verified") {
      throw new Error("organization_unverified");
    }

    const screeningQuestions = input.screeningQuestions
      .split(/\r?\n/)
      .map((question) => sanitizePlainText(question))
      .filter(Boolean)
      .slice(0, 12);
    if (screeningQuestions.some((question) => sensitiveQuestionPattern.test(question))) {
      throw new Error("sensitive_question");
    }
    const eligibility = evaluateJobEligibility({
      title: input.title,
      summary: input.summary,
      responsibilities: input.responsibilities,
      requirements: input.requirements,
      salaryMin: input.salaryMin,
      salaryMax: input.salaryMax,
      organizationIsCultural: Boolean(organization.isCultural),
      functionIsCultural: isCulturalFunctionForNonCulturalOrganization(
        input.functionId,
        `${input.title}\n${input.summary}\n${input.responsibilities}`,
      ),
      externalApplicationUrl: input.externalApplicationUrl,
      applicationEmail: input.applicationEmail,
    });
    if (input.saveAction === "submit" && !eligibility.eligibleForHumanReview) {
      throw new Error("not_eligible");
    }
    const duplicateCount = await db
      .prepare(
        `SELECT COUNT(*) AS count FROM jobs
         WHERE organization_id = ? AND lower(title) = lower(?)
         AND datetime(created_at) >= datetime('now', '-30 days')`,
      )
      .bind(organizationId, input.title)
      .first<{ count: number }>();
    if (Number(duplicateCount?.count ?? 0) >= 3) {
      eligibility.flags.push({
        code: "duplicate_posting",
        severity: "warning",
        message: "该组织近期多次创建相同标题职位。",
      });
    }

    const jobId = crypto.randomUUID();
    const slug = `${slugify(input.title)}-${jobId.slice(0, 6)}`;
    const status = input.saveAction === "submit" ? "submitted" : "draft";
    const deadline = new Date(input.applicationDeadline).toISOString();
    const statements = [
      db
        .prepare(
          `INSERT INTO jobs
           (id, slug, organization_id, created_by_user_id, title, function_id,
            employment_type, experience_level, vacancy_count, country, city, address,
            is_address_public, work_mode, remote_regions_json, weekly_hours, salary_min,
            salary_max, currency, pay_period, benefits, contract_start_date,
            contract_end_date, expected_start_date, application_deadline, summary,
            responsibilities, requirements, preferred_qualifications, skills_json,
            application_method, external_application_url, application_email, contact_name,
            is_contact_public, hiring_process, visa_support, accessibility_support,
            edi_statement, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          jobId,
          slug,
          organizationId,
          user.id,
          sanitizePlainText(input.title),
          input.functionId,
          input.employmentType,
          input.experienceLevel,
          input.vacancyCount,
          input.country,
          input.city || null,
          input.address || null,
          input.isAddressPublic ? 1 : 0,
          input.workMode,
          JSON.stringify(toList(input.remoteRegions)),
          input.weeklyHours ?? null,
          input.salaryMin,
          input.salaryMax,
          input.currency,
          input.payPeriod,
          sanitizePlainText(input.benefits),
          input.contractStartDate || null,
          input.contractEndDate || null,
          input.expectedStartDate || null,
          deadline,
          sanitizePlainText(input.summary),
          sanitizePlainText(input.responsibilities),
          sanitizePlainText(input.requirements),
          sanitizePlainText(input.preferredQualifications),
          JSON.stringify(input.skills),
          input.applicationMethod,
          input.externalApplicationUrl || null,
          input.applicationEmail || null,
          input.contactName || null,
          input.isContactPublic ? 1 : 0,
          sanitizePlainText(input.hiringProcess),
          input.visaSupport ? 1 : 0,
          sanitizePlainText(input.accessibilitySupport),
          sanitizePlainText(input.ediStatement),
          status,
        ),
      db.prepare("DELETE FROM job_form_autosaves WHERE user_id = ?").bind(user.id),
      db
        .prepare(
          `INSERT INTO job_status_events
           (id, job_id, from_status, to_status, actor_user_id, reason)
           VALUES (?, ?, NULL, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          jobId,
          status,
          user.id,
          input.saveAction === "submit" ? "submitted_for_human_review" : "draft_created",
        ),
    ];
    screeningQuestions.forEach((question, index) => {
      statements.push(
        db
          .prepare(
            `INSERT INTO screening_questions
             (id, job_id, prompt, response_type, is_required, sort_order, is_compliant)
             VALUES (?, ?, ?, 'short_text', 1, ?, 1)`,
          )
          .bind(crypto.randomUUID(), jobId, question, index),
      );
    });
    if (input.saveAction === "submit") {
      statements.push(
        db
          .prepare(
            `INSERT INTO moderation_cases
             (id, target_type, target_id, status, risk_flags_json, opened_by_user_id)
             VALUES (?, 'job', ?, 'open', ?, ?)`,
          )
          .bind(crypto.randomUUID(), jobId, JSON.stringify(eligibility.flags), user.id),
      );
    }
    await db.batch(statements);
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: input.saveAction === "submit" ? "job.submitted" : "job.draft_created",
      targetType: "job",
      targetId: jobId,
      organizationId,
      metadata: { eligibilityRule: eligibility.rule, riskFlagCount: eligibility.flags.length },
    });
    return redirectResponse(request, `/dashboard/recruiter/jobs/${jobId}/preview?created=1`);
  } catch (error) {
    const message =
      error instanceof Error && error.message === "organization_unverified"
        ? "组织通过验证后才能提交职位审核；你仍可先保存草稿。"
        : error instanceof Error && error.message === "sensitive_question"
          ? "筛选问题包含与工作无关的敏感信息要求。"
          : error instanceof Error && error.message === "not_eligible"
            ? "该组织与职位职能均不满足行业准入规则 A 或 B。"
            : "职位暂时无法保存，请检查表单后重试。";
    return redirectError(request, "/dashboard/recruiter/jobs/new", message);
  }
}

function toList(value: string) {
  return value
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 30);
}
