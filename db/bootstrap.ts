import { env } from "cloudflare:workers";
import { JOB_FUNCTIONS, ORGANIZATION_DISCIPLINES } from "@/domain/catalog";
import { DEMO_JOBS, DEMO_ORGANIZATIONS, DEMO_RESOURCE } from "./demo";

let initialized = false;

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT, role TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', email_verified_at TEXT, last_login_at TEXT,
    deleted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL, last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    user_agent TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS auth_tokens (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, type TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS user_profiles (
    user_id TEXT PRIMARY KEY, display_name TEXT NOT NULL, locale TEXT NOT NULL DEFAULT 'zh-CN',
    avatar_key TEXT, timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS seeker_profiles (
    user_id TEXT PRIMARY KEY, professional_title TEXT, country TEXT, city TEXT, bio TEXT,
    skills_json TEXT NOT NULL DEFAULT '[]', languages_json TEXT NOT NULL DEFAULT '[]',
    target_disciplines_json TEXT NOT NULL DEFAULT '[]', target_functions_json TEXT NOT NULL DEFAULT '[]',
    work_modes_json TEXT NOT NULL DEFAULT '[]', employment_types_json TEXT NOT NULL DEFAULT '[]',
    work_authorization TEXT, available_from TEXT, website_url TEXT,
    visibility TEXT NOT NULL DEFAULT 'applications_only',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS disciplines (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name_zh TEXT NOT NULL, name_en TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS job_functions (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name_zh TEXT NOT NULL, name_en TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, name_en TEXT,
    discipline_id TEXT, organization_type TEXT, size_band TEXT, country TEXT, city TEXT,
    website_url TEXT, email_domain TEXT, summary TEXT, mission TEXT, accessibility_statement TEXT,
    logo_key TEXT, cover_key TEXT, social_links_json TEXT NOT NULL DEFAULT '{}',
    is_cultural_sector INTEGER NOT NULL DEFAULT 0, verification_status TEXT NOT NULL DEFAULT 'not_submitted',
    verified_at TEXT, critical_fields_changed_at TEXT, deleted_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(discipline_id) REFERENCES disciplines(id)
  )`,
  `CREATE TABLE IF NOT EXISTS organization_members (
    id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL,
    accepted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(organization_id, user_id),
    FOREIGN KEY(organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS organization_invites (
    id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE, invited_by_user_id TEXT NOT NULL, expires_at TEXT NOT NULL,
    accepted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS organization_verification_requests (
    id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, submitted_by_user_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', registration_info TEXT, reviewer_reason TEXT,
    reviewed_by_user_id TEXT, submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS organization_verification_documents (
    id TEXT PRIMARY KEY, request_id TEXT NOT NULL, storage_key TEXT NOT NULL,
    original_name TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL,
    uploaded_by_user_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, organization_id TEXT NOT NULL,
    created_by_user_id TEXT NOT NULL, title TEXT NOT NULL, language TEXT NOT NULL DEFAULT 'zh-CN',
    function_id TEXT NOT NULL, employment_type TEXT NOT NULL, experience_level TEXT NOT NULL,
    vacancy_count INTEGER NOT NULL DEFAULT 1, country TEXT NOT NULL, city TEXT, address TEXT,
    is_address_public INTEGER NOT NULL DEFAULT 0, work_mode TEXT NOT NULL,
    remote_regions_json TEXT NOT NULL DEFAULT '[]', weekly_hours REAL,
    salary_min REAL, salary_max REAL, currency TEXT, pay_period TEXT, benefits TEXT,
    contract_start_date TEXT, contract_end_date TEXT, expected_start_date TEXT,
    published_at TEXT, application_deadline TEXT NOT NULL, summary TEXT NOT NULL,
    responsibilities TEXT NOT NULL, requirements TEXT NOT NULL, preferred_qualifications TEXT,
    skills_json TEXT NOT NULL DEFAULT '[]', application_method TEXT NOT NULL,
    external_application_url TEXT, application_email TEXT, contact_name TEXT,
    is_contact_public INTEGER NOT NULL DEFAULT 0, hiring_process TEXT,
    visa_support INTEGER NOT NULL DEFAULT 0, accessibility_support TEXT, edi_statement TEXT,
    status TEXT NOT NULL DEFAULT 'draft', featured INTEGER NOT NULL DEFAULT 0,
    closed_reason TEXT, expires_at TEXT, deleted_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK(salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max),
    CHECK(status NOT IN ('published','scheduled') OR (salary_min IS NOT NULL AND salary_max IS NOT NULL AND currency IS NOT NULL AND pay_period IS NOT NULL))
  )`,
  `CREATE INDEX IF NOT EXISTS jobs_public_search_idx ON jobs(status, published_at, application_deadline)`,
  `CREATE INDEX IF NOT EXISTS jobs_location_mode_idx ON jobs(country, city, work_mode)`,
  `CREATE TABLE IF NOT EXISTS job_status_events (
    id TEXT PRIMARY KEY, job_id TEXT NOT NULL, from_status TEXT, to_status TEXT NOT NULL,
    actor_user_id TEXT, reason TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS screening_questions (
    id TEXT PRIMARY KEY, job_id TEXT NOT NULL, prompt TEXT NOT NULL,
    response_type TEXT NOT NULL DEFAULT 'short_text', is_required INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0, is_compliant INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS resumes (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, storage_key TEXT NOT NULL,
    original_name TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0, deleted_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS portfolio_items (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, role TEXT, year INTEGER,
    description TEXT, skills_json TEXT NOT NULL DEFAULT '[]', image_keys_json TEXT NOT NULL DEFAULT '[]',
    video_url TEXT, external_url TEXT, sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS saved_jobs (
    user_id TEXT NOT NULL, job_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id, job_id)
  )`,
  `CREATE TABLE IF NOT EXISTS saved_searches (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, query_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS job_alerts (
    id TEXT PRIMARY KEY, saved_search_id TEXT NOT NULL, frequency TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1, last_sent_at TEXT, next_run_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY, job_id TEXT NOT NULL, seeker_user_id TEXT NOT NULL, resume_id TEXT,
    cover_letter TEXT, status TEXT NOT NULL DEFAULT 'draft', stage TEXT NOT NULL DEFAULT 'new',
    submitted_at TEXT, withdrawn_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(seeker_user_id, job_id)
  )`,
  `CREATE TABLE IF NOT EXISTS application_events (
    id TEXT PRIMARY KEY, application_id TEXT NOT NULL, event_type TEXT NOT NULL, from_value TEXT,
    to_value TEXT, actor_user_id TEXT, visible_to_seeker INTEGER NOT NULL DEFAULT 1,
    metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS application_answers (
    id TEXT PRIMARY KEY, application_id TEXT NOT NULL, question_id TEXT NOT NULL,
    answer TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(application_id, question_id)
  )`,
  `CREATE TABLE IF NOT EXISTS recruiter_notes (
    id TEXT PRIMARY KEY, application_id TEXT NOT NULL, author_user_id TEXT NOT NULL, body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, type TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
    action_url TEXT, read_at TEXT, idempotency_key TEXT UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS email_preferences (
    user_id TEXT PRIMARY KEY, application_updates INTEGER NOT NULL DEFAULT 1,
    job_alerts INTEGER NOT NULL DEFAULT 1, product_news INTEGER NOT NULL DEFAULT 0,
    unsubscribed_all_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY, reporter_user_id TEXT, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
    reason_code TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS moderation_cases (
    id TEXT PRIMARY KEY, target_type TEXT NOT NULL, target_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
    risk_flags_json TEXT NOT NULL DEFAULT '[]', assigned_to_user_id TEXT, opened_by_user_id TEXT,
    resolution_reason TEXT, resolved_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS moderation_events (
    id TEXT PRIMARY KEY, case_id TEXT NOT NULL, actor_user_id TEXT NOT NULL, action TEXT NOT NULL,
    reason TEXT NOT NULL, metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS resources (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title_zh TEXT NOT NULL, title_en TEXT NOT NULL,
    excerpt_zh TEXT NOT NULL, excerpt_en TEXT NOT NULL, body_zh TEXT NOT NULL, body_en TEXT NOT NULL,
    author_name TEXT NOT NULL, status TEXT NOT NULL, published_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS feature_flags (
    key TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, config_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT NOT NULL, action TEXT NOT NULL, window_start TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(key, action, window_start)
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY, actor_user_id TEXT, actor_type TEXT NOT NULL, action TEXT NOT NULL,
    target_type TEXT NOT NULL, target_id TEXT, organization_id TEXT, request_id TEXT, ip_hash TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS webhook_events (
    id TEXT PRIMARY KEY, provider TEXT NOT NULL, provider_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL, payload_hash TEXT NOT NULL, processed_at TEXT, status TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_event_id)
  )`,
  `CREATE TABLE IF NOT EXISTS commerce_products (
    id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name_zh TEXT NOT NULL, name_en TEXT NOT NULL,
    amount INTEGER NOT NULL, currency TEXT NOT NULL, featured_days INTEGER, job_credits INTEGER,
    is_active INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, organization_id TEXT, purchaser_user_id TEXT NOT NULL, product_id TEXT NOT NULL,
    amount INTEGER NOT NULL, currency TEXT NOT NULL, tax_amount INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending', provider_checkout_id TEXT UNIQUE, receipt_url TEXT,
    invoice_metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY, order_id TEXT NOT NULL, provider_payment_id TEXT NOT NULL UNIQUE,
    amount INTEGER NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL,
    refund_amount INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
];

export async function ensureDatabase() {
  if (initialized) return env.DB;
  if (!env.DB) throw new Error("Database binding is unavailable.");

  await env.DB.batch(schemaStatements.map((statement) => env.DB.prepare(statement)));
  await seedCatalogAndDemoContent(env.DB);
  initialized = true;
  return env.DB;
}

async function seedCatalogAndDemoContent(db: D1Database) {
  const statements: D1PreparedStatement[] = [];

  for (const item of ORGANIZATION_DISCIPLINES) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO disciplines
           (id, slug, name_zh, name_en, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?, 1)`,
        )
        .bind(item.id, item.slug, item.zh, item.en, item.order),
    );
  }
  for (const item of JOB_FUNCTIONS) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO job_functions
           (id, slug, name_zh, name_en, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?, 1)`,
        )
        .bind(item.id, item.slug, item.zh, item.en, item.order),
    );
  }
  for (const organization of DEMO_ORGANIZATIONS) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO organizations
           (id, slug, name, name_en, discipline_id, organization_type, size_band, country, city,
            website_url, summary, mission, accessibility_statement, is_cultural_sector,
            verification_status, verified_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', CURRENT_TIMESTAMP)`,
        )
        .bind(
          organization.id,
          organization.slug,
          organization.name,
          organization.nameEn,
          organization.disciplineId,
          organization.type,
          organization.size,
          organization.country,
          organization.city,
          organization.website,
          organization.summary,
          organization.mission,
          organization.accessibility,
          organization.id !== "org-northstar" ? 1 : 0,
        ),
    );
  }
  for (const job of DEMO_JOBS) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO jobs
           (id, slug, organization_id, created_by_user_id, title, function_id, employment_type,
            experience_level, country, city, work_mode, weekly_hours, salary_min, salary_max,
            currency, pay_period, published_at, application_deadline, expected_start_date,
            summary, responsibilities, requirements, preferred_qualifications, benefits,
            skills_json, application_method, external_application_url, hiring_process,
            visa_support, accessibility_support, edi_statement, status, featured)
           VALUES (?, ?, ?, 'system-demo', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`,
        )
        .bind(
          job.id,
          job.slug,
          job.organizationId,
          job.title,
          job.functionId,
          job.employmentType,
          job.experienceLevel,
          job.country,
          job.city,
          job.workMode,
          job.weeklyHours,
          job.salaryMin,
          job.salaryMax,
          job.currency,
          job.payPeriod,
          job.publishedAt,
          job.applicationDeadline,
          job.expectedStartDate,
          job.summary,
          job.responsibilities,
          job.requirements,
          job.preferredQualifications,
          job.benefits,
          JSON.stringify(job.skills),
          job.applicationMethod,
          job.applicationMethod === "external_url"
            ? "https://example.org/northstar/apply/visual-brand-designer"
            : null,
          job.hiringProcess,
          job.visaSupport ? 1 : 0,
          job.accessibilitySupport,
          job.ediStatement,
          job.featured ? 1 : 0,
        ),
    );
  }

  statements.push(
    db
      .prepare(
        `INSERT OR IGNORE INTO resources
         (id, slug, title_zh, title_en, excerpt_zh, excerpt_en, body_zh, body_en,
          author_name, status, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`,
      )
      .bind(
        DEMO_RESOURCE.id,
        DEMO_RESOURCE.slug,
        DEMO_RESOURCE.titleZh,
        DEMO_RESOURCE.titleEn,
        DEMO_RESOURCE.excerptZh,
        DEMO_RESOURCE.excerptEn,
        DEMO_RESOURCE.bodyZh,
        DEMO_RESOURCE.bodyEn,
        DEMO_RESOURCE.author,
        DEMO_RESOURCE.publishedAt,
      ),
    db
      .prepare(
        `INSERT OR IGNORE INTO feature_flags (key, enabled, config_json)
         VALUES ('payments', 0, '{"mode":"beta-free"}')`,
      ),
    db
      .prepare(
        `INSERT OR IGNORE INTO feature_flags (key, enabled, config_json)
         VALUES ('career_opportunities', 0, '{"separateFromJobs":true}')`,
      ),
  );

  for (let start = 0; start < statements.length; start += 40) {
    await db.batch(statements.slice(start, start + 40));
  }
}
