import { z } from "zod";

export const JOB_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "changes_requested",
  "approved",
  "scheduled",
  "published",
  "paused",
  "closed",
  "expired",
  "archived",
  "rejected",
  "suspended",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export const LEGAL_JOB_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  draft: ["submitted", "archived"],
  submitted: ["under_review", "draft"],
  under_review: ["changes_requested", "approved", "rejected", "suspended"],
  changes_requested: ["submitted", "archived"],
  approved: ["scheduled", "published", "draft"],
  scheduled: ["published", "paused", "closed"],
  published: ["paused", "closed", "expired", "suspended"],
  paused: ["published", "closed", "archived"],
  closed: ["archived", "draft"],
  expired: ["archived", "draft"],
  archived: ["draft"],
  rejected: ["draft", "archived"],
  suspended: ["under_review", "closed", "archived"],
};

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .or(z.literal(""))
  .refine((value) => !value || /^https?:\/\//i.test(value), "URL 必须以 http:// 或 https:// 开头");

export const jobDraftSchema = z
  .object({
    organizationId: z.string().min(1),
    title: z.string().trim().min(3).max(120),
    functionId: z.string().min(1),
    employmentType: z.enum([
      "full_time",
      "part_time",
      "fixed_term",
      "contract",
      "temporary",
      "seasonal",
      "freelance",
      "paid_internship",
    ]),
    experienceLevel: z.enum(["entry", "junior", "mid", "senior", "manager", "director"]),
    vacancyCount: z.coerce.number().int().min(1).max(100).default(1),
    country: z.string().trim().min(2).max(80),
    city: z.string().trim().max(80).optional().default(""),
    address: z.string().trim().max(300).optional().default(""),
    isAddressPublic: z.boolean().default(false),
    workMode: z.enum(["onsite", "hybrid", "remote"]),
    remoteRegions: z.string().trim().max(1000).optional().default(""),
    weeklyHours: z.coerce.number().min(1).max(168).optional(),
    salaryMin: z.coerce.number().positive(),
    salaryMax: z.coerce.number().positive(),
    currency: z.string().trim().length(3).transform((value) => value.toUpperCase()),
    payPeriod: z.enum(["hour", "month", "year", "project"]),
    applicationDeadline: z.string().min(10),
    expectedStartDate: z.string().optional().default(""),
    contractStartDate: z.string().optional().default(""),
    contractEndDate: z.string().optional().default(""),
    summary: z.string().trim().min(40).max(1200),
    responsibilities: z.string().trim().min(40).max(6000),
    requirements: z.string().trim().min(20).max(6000),
    preferredQualifications: z.string().trim().max(4000).optional().default(""),
    benefits: z.string().trim().max(3000).optional().default(""),
    skills: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
    applicationMethod: z.enum(["internal", "external_url", "email"]),
    externalApplicationUrl: optionalUrl,
    applicationEmail: z.string().email().optional().or(z.literal("")),
    contactName: z.string().trim().max(120).optional().default(""),
    isContactPublic: z.boolean().default(false),
    hiringProcess: z.string().trim().max(3000).optional().default(""),
    visaSupport: z.coerce.boolean().default(false),
    accessibilitySupport: z.string().trim().max(3000).optional().default(""),
    ediStatement: z.string().trim().max(3000).optional().default(""),
    screeningQuestions: z.string().trim().max(4000).optional().default(""),
    saveAction: z.enum(["draft", "submit"]).default("draft"),
  })
  .superRefine((value, context) => {
    if (value.salaryMin > value.salaryMax) {
      context.addIssue({
        code: "custom",
        path: ["salaryMax"],
        message: "薪酬上限不得低于下限",
      });
    }
    const deadline = new Date(value.applicationDeadline);
    if (Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
      context.addIssue({
        code: "custom",
        path: ["applicationDeadline"],
        message: "申请截止时间必须晚于当前时间",
      });
    }
    if (value.applicationMethod === "external_url" && !value.externalApplicationUrl) {
      context.addIssue({
        code: "custom",
        path: ["externalApplicationUrl"],
        message: "外部申请职位必须提供申请 URL",
      });
    }
    if (value.applicationMethod === "email" && !value.applicationEmail) {
      context.addIssue({
        code: "custom",
        path: ["applicationEmail"],
        message: "邮件申请职位必须提供邮箱",
      });
    }
  });

export type JobDraftInput = z.infer<typeof jobDraftSchema>;

const paymentPatterns = [
  /先.{0,8}(付款|缴费|交费)/i,
  /(培训费|押金|保证金|入职费|材料费)/i,
  /pay.{0,12}(fee|deposit).{0,12}(apply|start|job)/i,
];

const exclusionPatterns = [
  /(仅限|只招).{0,8}(男性|女性|未婚|已婚)/i,
  /(婚育|宗教|民族|身体照片|全身照)/i,
  /(male only|female only|marital status|religion|body photo)/i,
];

export type EligibilityInput = Pick<
  JobDraftInput,
  "title" | "summary" | "responsibilities" | "requirements" | "salaryMin" | "salaryMax"
> & {
  organizationIsCultural: boolean;
  functionIsCultural: boolean;
  externalApplicationUrl?: string;
  applicationEmail?: string;
};

export type RiskFlag = {
  code: string;
  severity: "info" | "warning" | "high";
  message: string;
};

export function evaluateJobEligibility(input: EligibilityInput) {
  const text = [input.title, input.summary, input.responsibilities, input.requirements].join("\n");
  const flags: RiskFlag[] = [];
  const eligibleBySector = input.organizationIsCultural;
  const eligibleByFunction = input.functionIsCultural;

  if (!eligibleBySector && !eligibleByFunction) {
    flags.push({
      code: "industry_relevance",
      severity: "high",
      message: "组织领域与职位职能均未明确满足艺术文化行业准入规则。",
    });
  }
  if (!input.salaryMin || !input.salaryMax) {
    flags.push({
      code: "salary_missing",
      severity: "high",
      message: "正式职位缺少完整薪酬区间。",
    });
  }
  if (input.salaryMin > input.salaryMax) {
    flags.push({
      code: "salary_anomaly",
      severity: "high",
      message: "薪酬下限高于上限。",
    });
  }
  if (
    input.salaryMin > 0 &&
    (input.salaryMax / input.salaryMin > 10 || input.salaryMax > 1_000_000_000)
  ) {
    flags.push({
      code: "salary_outlier",
      severity: "warning",
      message: "薪酬跨度或数值异常，请结合币种与计薪周期人工复核。",
    });
  }
  if (paymentPatterns.some((pattern) => pattern.test(text))) {
    flags.push({
      code: "candidate_payment",
      severity: "high",
      message: "文本可能要求求职者付款或购买培训。",
    });
  }
  if (exclusionPatterns.some((pattern) => pattern.test(text))) {
    flags.push({
      code: "exclusionary_language",
      severity: "high",
      message: "文本可能包含与工作无关的敏感或排他性要求。",
    });
  }
  const host = safeHost(input.externalApplicationUrl);
  const emailDomain = input.applicationEmail?.split("@")[1]?.toLowerCase();
  if (host && emailDomain && host !== emailDomain && !host.endsWith(`.${emailDomain}`)) {
    flags.push({
      code: "domain_mismatch",
      severity: "warning",
      message: "申请链接域名与申请邮箱域名不一致，请人工核验。",
    });
  }

  return {
    eligibleForHumanReview: eligibleBySector || eligibleByFunction,
    rule: eligibleBySector ? "A" : eligibleByFunction ? "B" : "none",
    flags,
  };
}

export function canTransitionJob(from: JobStatus, to: JobStatus) {
  return LEGAL_JOB_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isJobAccepting(
  status: JobStatus,
  deadline: string,
  now = new Date(),
) {
  return status === "published" && new Date(deadline).getTime() > now.getTime();
}

export function sanitizePlainText(value: string) {
  return value
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\u0000/g, "")
    .trim();
}

function safeHost(value?: string) {
  if (!value) return undefined;
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return undefined;
  }
}
