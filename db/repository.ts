import { z } from "zod";
import { ensureDatabase } from "./bootstrap";

export const jobSearchSchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  location: z.string().trim().max(100).optional().default(""),
  workMode: z.enum(["onsite", "hybrid", "remote"]).optional(),
  discipline: z.string().trim().max(80).optional(),
  function: z.string().trim().max(80).optional(),
  employmentType: z.string().trim().max(40).optional(),
  experience: z.string().trim().max(40).optional(),
  currency: z.string().trim().length(3).optional(),
  payPeriod: z.enum(["hour", "month", "year", "project"]).optional(),
  salaryMin: z.coerce.number().nonnegative().optional(),
  visa: z.enum(["1"]).optional(),
  accessibility: z.enum(["1"]).optional(),
  postedWithin: z.coerce.number().int().min(1).max(365).optional(),
  deadlineWithin: z.coerce.number().int().min(1).max(365).optional(),
  sort: z.enum(["relevance", "newest", "closing"]).optional().default("relevance"),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
});

export type JobSearchInput = z.infer<typeof jobSearchSchema>;

export type PublicJob = {
  id: string;
  slug: string;
  organizationId: string;
  organizationSlug: string;
  organizationName: string;
  organizationNameEn: string | null;
  organizationVerified: string;
  organizationDisciplineId: string | null;
  organizationDisciplineZh: string | null;
  organizationDisciplineEn: string | null;
  organizationType: string | null;
  organizationSize: string | null;
  organizationCountry: string | null;
  organizationCity: string | null;
  organizationWebsite: string | null;
  organizationSummary: string | null;
  organizationMission: string | null;
  organizationAccessibility: string | null;
  title: string;
  functionId: string;
  functionZh: string;
  functionEn: string;
  employmentType: string;
  experienceLevel: string;
  vacancyCount: number;
  country: string;
  city: string | null;
  workMode: "onsite" | "hybrid" | "remote";
  weeklyHours: number | null;
  salaryMin: number;
  salaryMax: number;
  currency: string;
  payPeriod: "hour" | "month" | "year" | "project";
  publishedAt: string;
  applicationDeadline: string;
  expectedStartDate: string | null;
  summary: string;
  responsibilities: string;
  requirements: string;
  preferredQualifications: string | null;
  benefits: string | null;
  skillsJson: string;
  applicationMethod: "internal" | "external_url" | "email";
  externalApplicationUrl: string | null;
  applicationEmail: string | null;
  hiringProcess: string | null;
  visaSupport: number;
  accessibilitySupport: string | null;
  ediStatement: string | null;
  status: string;
  featured: number;
  isExpired: number;
};

export type PublicOrganization = {
  id: string;
  slug: string;
  name: string;
  nameEn: string | null;
  disciplineId: string | null;
  disciplineZh: string | null;
  disciplineEn: string | null;
  organizationType: string | null;
  sizeBand: string | null;
  country: string | null;
  city: string | null;
  websiteUrl: string | null;
  summary: string | null;
  mission: string | null;
  accessibilityStatement: string | null;
  verificationStatus: string;
  verifiedAt: string | null;
};

export type TaxonomyOption = {
  id: string;
  slug: string;
  nameZh: string;
  nameEn: string;
};

const publicJobSelect = `
  SELECT
    j.id,
    j.slug,
    j.organization_id AS organizationId,
    o.slug AS organizationSlug,
    o.name AS organizationName,
    o.name_en AS organizationNameEn,
    o.verification_status AS organizationVerified,
    o.discipline_id AS organizationDisciplineId,
    d.name_zh AS organizationDisciplineZh,
    d.name_en AS organizationDisciplineEn,
    o.organization_type AS organizationType,
    o.size_band AS organizationSize,
    o.country AS organizationCountry,
    o.city AS organizationCity,
    o.website_url AS organizationWebsite,
    o.summary AS organizationSummary,
    o.mission AS organizationMission,
    o.accessibility_statement AS organizationAccessibility,
    j.title,
    j.function_id AS functionId,
    f.name_zh AS functionZh,
    f.name_en AS functionEn,
    j.employment_type AS employmentType,
    j.experience_level AS experienceLevel,
    j.vacancy_count AS vacancyCount,
    j.country,
    j.city,
    j.work_mode AS workMode,
    j.weekly_hours AS weeklyHours,
    j.salary_min AS salaryMin,
    j.salary_max AS salaryMax,
    j.currency,
    j.pay_period AS payPeriod,
    j.published_at AS publishedAt,
    j.application_deadline AS applicationDeadline,
    j.expected_start_date AS expectedStartDate,
    j.summary,
    j.responsibilities,
    j.requirements,
    j.preferred_qualifications AS preferredQualifications,
    j.benefits,
    j.skills_json AS skillsJson,
    j.application_method AS applicationMethod,
    j.external_application_url AS externalApplicationUrl,
    j.application_email AS applicationEmail,
    j.hiring_process AS hiringProcess,
    j.visa_support AS visaSupport,
    j.accessibility_support AS accessibilitySupport,
    j.edi_statement AS ediStatement,
    j.status,
    j.featured,
    CASE WHEN datetime(j.application_deadline) <= datetime('now') THEN 1 ELSE 0 END AS isExpired
  FROM jobs j
  JOIN organizations o ON o.id = j.organization_id
  JOIN job_functions f ON f.id = j.function_id
  LEFT JOIN disciplines d ON d.id = o.discipline_id
`;

export async function searchJobs(input: JobSearchInput, pageSize = 10) {
  const db = await ensureDatabase();
  const where = [
    "j.deleted_at IS NULL",
    "j.status = 'published'",
    "o.verification_status = 'verified'",
    "datetime(j.application_deadline) > datetime('now')",
  ];
  const bindings: unknown[] = [];

  if (input.q) {
    const pattern = `%${escapeLike(input.q)}%`;
    where.push(
      `(j.title LIKE ? ESCAPE '\\' OR o.name LIKE ? ESCAPE '\\' OR j.summary LIKE ? ESCAPE '\\' OR j.skills_json LIKE ? ESCAPE '\\')`,
    );
    bindings.push(pattern, pattern, pattern, pattern);
  }
  if (input.location) {
    const pattern = `%${escapeLike(input.location)}%`;
    where.push(`(j.country LIKE ? ESCAPE '\\' OR j.city LIKE ? ESCAPE '\\')`);
    bindings.push(pattern, pattern);
  }
  if (input.workMode) {
    where.push("j.work_mode = ?");
    bindings.push(input.workMode);
  }
  if (input.discipline) {
    where.push("(d.slug = ? OR d.id = ?)");
    bindings.push(input.discipline, input.discipline);
  }
  if (input.function) {
    where.push("(f.slug = ? OR f.id = ?)");
    bindings.push(input.function, input.function);
  }
  if (input.employmentType) {
    where.push("j.employment_type = ?");
    bindings.push(input.employmentType);
  }
  if (input.experience) {
    where.push("j.experience_level = ?");
    bindings.push(input.experience);
  }
  if (input.currency) {
    where.push("j.currency = ?");
    bindings.push(input.currency.toUpperCase());
  }
  if (input.payPeriod) {
    where.push("j.pay_period = ?");
    bindings.push(input.payPeriod);
  }
  if (input.salaryMin !== undefined) {
    where.push("j.salary_max >= ?");
    bindings.push(input.salaryMin);
  }
  if (input.visa) where.push("j.visa_support = 1");
  if (input.accessibility) {
    where.push("j.accessibility_support IS NOT NULL AND length(trim(j.accessibility_support)) > 0");
  }
  if (input.postedWithin) {
    where.push("datetime(j.published_at) >= datetime('now', ?)");
    bindings.push(`-${input.postedWithin} days`);
  }
  if (input.deadlineWithin) {
    where.push("datetime(j.application_deadline) <= datetime('now', ?)");
    bindings.push(`+${input.deadlineWithin} days`);
  }

  const orderBy =
    input.sort === "newest"
      ? "datetime(j.published_at) DESC, j.id ASC"
      : input.sort === "closing"
        ? "datetime(j.application_deadline) ASC, j.id ASC"
        : "j.featured DESC, datetime(j.published_at) DESC, j.id ASC";

  const offset = (input.page - 1) * pageSize;
  const whereSql = where.join(" AND ");
  const dataStatement = db
    .prepare(`${publicJobSelect} WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .bind(...bindings, pageSize, offset);
  const countStatement = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM jobs j
       JOIN organizations o ON o.id = j.organization_id
       JOIN job_functions f ON f.id = j.function_id
       LEFT JOIN disciplines d ON d.id = o.discipline_id
       WHERE ${whereSql}`,
    )
    .bind(...bindings);

  const [data, count] = await Promise.all([
    dataStatement.all<PublicJob>(),
    countStatement.first<{ total: number }>(),
  ]);

  return {
    jobs: data.results ?? [],
    total: Number(count?.total ?? 0),
    page: input.page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(Number(count?.total ?? 0) / pageSize)),
  };
}

export async function getHomeData() {
  const db = await ensureDatabase();
  const [jobs, organizations, disciplines, resource] = await Promise.all([
    db
      .prepare(
        `${publicJobSelect}
         WHERE j.status = 'published'
           AND datetime(j.application_deadline) > datetime('now')
           AND o.verification_status = 'verified'
         ORDER BY j.featured DESC, datetime(j.published_at) DESC
         LIMIT 5`,
      )
      .all<PublicJob>(),
    db
      .prepare(
        `SELECT
           o.id, o.slug, o.name, o.name_en AS nameEn, o.discipline_id AS disciplineId,
           d.name_zh AS disciplineZh, d.name_en AS disciplineEn,
           o.organization_type AS organizationType, o.size_band AS sizeBand,
           o.country, o.city, o.website_url AS websiteUrl, o.summary, o.mission,
           o.accessibility_statement AS accessibilityStatement,
           o.verification_status AS verificationStatus, o.verified_at AS verifiedAt
         FROM organizations o
         LEFT JOIN disciplines d ON d.id = o.discipline_id
         WHERE o.verification_status = 'verified' AND o.deleted_at IS NULL
         ORDER BY o.verified_at DESC, o.name ASC
         LIMIT 4`,
      )
      .all<PublicOrganization>(),
    db
      .prepare(
        `SELECT id, slug, name_zh AS nameZh, name_en AS nameEn
         FROM disciplines WHERE is_active = 1 ORDER BY sort_order LIMIT 8`,
      )
      .all<TaxonomyOption>(),
    db
      .prepare(
        `SELECT id, slug, title_zh AS titleZh, title_en AS titleEn,
         excerpt_zh AS excerptZh, excerpt_en AS excerptEn, body_zh AS bodyZh,
         body_en AS bodyEn, author_name AS authorName, published_at AS publishedAt
         FROM resources WHERE status = 'published'
         ORDER BY datetime(published_at) DESC LIMIT 1`,
      )
      .first<ResourceArticle>(),
  ]);
  return {
    jobs: jobs.results ?? [],
    organizations: organizations.results ?? [],
    disciplines: disciplines.results ?? [],
    resource,
  };
}

export async function listActiveTaxonomy() {
  const db = await ensureDatabase();
  const [disciplines, functions] = await Promise.all([
    db
      .prepare(
        `SELECT id, slug, name_zh AS nameZh, name_en AS nameEn
         FROM disciplines WHERE is_active = 1 ORDER BY sort_order`,
      )
      .all<TaxonomyOption>(),
    db
      .prepare(
        `SELECT id, slug, name_zh AS nameZh, name_en AS nameEn
         FROM job_functions WHERE is_active = 1 ORDER BY sort_order`,
      )
      .all<TaxonomyOption>(),
  ]);
  return {
    disciplines: disciplines.results ?? [],
    functions: functions.results ?? [],
  };
}

export async function getJobBySlug(slug: string) {
  const db = await ensureDatabase();
  return db
    .prepare(
      `${publicJobSelect}
       WHERE j.slug = ?
         AND j.deleted_at IS NULL
         AND j.status IN ('published','expired','closed','paused')
       LIMIT 1`,
    )
    .bind(slug)
    .first<PublicJob>();
}

export async function getJobById(id: string, includeDrafts = false) {
  const db = await ensureDatabase();
  const statusClause = includeDrafts
    ? ""
    : "AND j.status IN ('published','expired','closed','paused')";
  return db
    .prepare(
      `${publicJobSelect}
       WHERE j.id = ? AND j.deleted_at IS NULL ${statusClause}
       LIMIT 1`,
    )
    .bind(id)
    .first<PublicJob>();
}

export async function getRelatedJobs(job: PublicJob) {
  const db = await ensureDatabase();
  const result = await db
    .prepare(
      `${publicJobSelect}
       WHERE j.id <> ?
         AND j.status = 'published'
         AND datetime(j.application_deadline) > datetime('now')
         AND (j.function_id = ? OR o.discipline_id = ?)
       ORDER BY CASE WHEN j.function_id = ? THEN 0 ELSE 1 END, datetime(j.published_at) DESC
       LIMIT 3`,
    )
    .bind(job.id, job.functionId, job.organizationDisciplineId, job.functionId)
    .all<PublicJob>();
  return result.results ?? [];
}

export async function getOrganizationBySlug(slug: string) {
  const db = await ensureDatabase();
  const organization = await db
    .prepare(
      `SELECT
         o.id, o.slug, o.name, o.name_en AS nameEn, o.discipline_id AS disciplineId,
         d.name_zh AS disciplineZh, d.name_en AS disciplineEn,
         o.organization_type AS organizationType, o.size_band AS sizeBand,
         o.country, o.city, o.website_url AS websiteUrl, o.summary, o.mission,
         o.accessibility_statement AS accessibilityStatement,
         o.verification_status AS verificationStatus, o.verified_at AS verifiedAt
       FROM organizations o
       LEFT JOIN disciplines d ON d.id = o.discipline_id
       WHERE o.slug = ? AND o.deleted_at IS NULL
         AND o.verification_status = 'verified'
       LIMIT 1`,
    )
    .bind(slug)
    .first<PublicOrganization>();
  if (!organization) return null;
  const jobs = await db
    .prepare(
      `${publicJobSelect}
       WHERE j.organization_id = ?
         AND j.status = 'published'
         AND datetime(j.application_deadline) > datetime('now')
       ORDER BY datetime(j.published_at) DESC`,
    )
    .bind(organization.id)
    .all<PublicJob>();
  return { organization, jobs: jobs.results ?? [] };
}

export async function listVerifiedOrganizations() {
  const db = await ensureDatabase();
  const result = await db
    .prepare(
      `SELECT
         o.id, o.slug, o.name, o.name_en AS nameEn, o.discipline_id AS disciplineId,
         d.name_zh AS disciplineZh, d.name_en AS disciplineEn,
         o.organization_type AS organizationType, o.size_band AS sizeBand,
         o.country, o.city, o.website_url AS websiteUrl, o.summary, o.mission,
         o.accessibility_statement AS accessibilityStatement,
         o.verification_status AS verificationStatus, o.verified_at AS verifiedAt
       FROM organizations o
       LEFT JOIN disciplines d ON d.id = o.discipline_id
       WHERE o.verification_status = 'verified' AND o.deleted_at IS NULL
       ORDER BY o.name ASC`,
    )
    .all<PublicOrganization>();
  return result.results ?? [];
}

export type ResourceArticle = {
  id: string;
  slug: string;
  titleZh: string;
  titleEn: string;
  excerptZh: string;
  excerptEn: string;
  bodyZh: string;
  bodyEn: string;
  authorName: string;
  publishedAt: string;
};

export async function listResources() {
  const db = await ensureDatabase();
  const result = await db
    .prepare(
      `SELECT id, slug, title_zh AS titleZh, title_en AS titleEn,
       excerpt_zh AS excerptZh, excerpt_en AS excerptEn, body_zh AS bodyZh,
       body_en AS bodyEn, author_name AS authorName, published_at AS publishedAt
       FROM resources WHERE status = 'published'
       ORDER BY datetime(published_at) DESC`,
    )
    .all<ResourceArticle>();
  return result.results ?? [];
}

export async function getResourceBySlug(slug: string) {
  const db = await ensureDatabase();
  return db
    .prepare(
      `SELECT id, slug, title_zh AS titleZh, title_en AS titleEn,
       excerpt_zh AS excerptZh, excerpt_en AS excerptEn, body_zh AS bodyZh,
       body_en AS bodyEn, author_name AS authorName, published_at AS publishedAt
       FROM resources WHERE slug = ? AND status = 'published' LIMIT 1`,
    )
    .bind(slug)
    .first<ResourceArticle>();
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
