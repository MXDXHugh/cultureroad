import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
};

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash"),
    role: text("role", { enum: ["seeker", "recruiter", "admin"] }).notNull(),
    status: text("status", { enum: ["pending", "active", "suspended", "deleted"] })
      .notNull()
      .default("pending"),
    emailVerifiedAt: text("email_verified_at"),
    lastLoginAt: text("last_login_at"),
    deletedAt: text("deleted_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("users_email_unique").on(table.email),
    index("users_role_status_idx").on(table.role, table.status),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    lastSeenAt: text("last_seen_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    userAgent: text("user_agent"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("sessions_token_hash_unique").on(table.tokenHash),
    index("sessions_user_expires_idx").on(table.userId, table.expiresAt),
  ],
);

export const authTokens = sqliteTable(
  "auth_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["verify_email", "reset_password", "invite"] }).notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    usedAt: text("used_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("auth_tokens_hash_unique").on(table.tokenHash),
    index("auth_tokens_user_type_idx").on(table.userId, table.type),
  ],
);

export const userProfiles = sqliteTable("user_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  locale: text("locale").notNull().default("zh-CN"),
  avatarKey: text("avatar_key"),
  timezone: text("timezone").notNull().default("Asia/Shanghai"),
  ...timestamps,
});

export const seekerProfiles = sqliteTable(
  "seeker_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    professionalTitle: text("professional_title"),
    country: text("country"),
    city: text("city"),
    bio: text("bio"),
    skillsJson: text("skills_json").notNull().default("[]"),
    languagesJson: text("languages_json").notNull().default("[]"),
    targetDisciplinesJson: text("target_disciplines_json").notNull().default("[]"),
    targetFunctionsJson: text("target_functions_json").notNull().default("[]"),
    workModesJson: text("work_modes_json").notNull().default("[]"),
    employmentTypesJson: text("employment_types_json").notNull().default("[]"),
    workAuthorization: text("work_authorization"),
    availableFrom: text("available_from"),
    websiteUrl: text("website_url"),
    visibility: text("visibility", {
      enum: ["private", "applications_only", "verified_recruiters"],
    })
      .notNull()
      .default("applications_only"),
    ...timestamps,
  },
  (table) => [index("seeker_profiles_visibility_idx").on(table.visibility)],
);

export const disciplines = sqliteTable(
  "disciplines",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    nameZh: text("name_zh").notNull(),
    nameEn: text("name_en").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("disciplines_slug_unique").on(table.slug),
    index("disciplines_active_sort_idx").on(table.isActive, table.sortOrder),
  ],
);

export const jobFunctions = sqliteTable(
  "job_functions",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    nameZh: text("name_zh").notNull(),
    nameEn: text("name_en").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("job_functions_slug_unique").on(table.slug),
    index("job_functions_active_sort_idx").on(table.isActive, table.sortOrder),
  ],
);

export const organizations = sqliteTable(
  "organizations",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    nameEn: text("name_en"),
    disciplineId: text("discipline_id").references(() => disciplines.id),
    organizationType: text("organization_type"),
    sizeBand: text("size_band"),
    country: text("country"),
    city: text("city"),
    websiteUrl: text("website_url"),
    emailDomain: text("email_domain"),
    summary: text("summary"),
    mission: text("mission"),
    accessibilityStatement: text("accessibility_statement"),
    logoKey: text("logo_key"),
    coverKey: text("cover_key"),
    socialLinksJson: text("social_links_json").notNull().default("{}"),
    isCulturalSector: integer("is_cultural_sector", { mode: "boolean" })
      .notNull()
      .default(false),
    verificationStatus: text("verification_status", {
      enum: ["not_submitted", "pending", "needs_information", "verified", "rejected", "suspended"],
    })
      .notNull()
      .default("not_submitted"),
    verifiedAt: text("verified_at"),
    criticalFieldsChangedAt: text("critical_fields_changed_at"),
    deletedAt: text("deleted_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("organizations_slug_unique").on(table.slug),
    index("organizations_verification_idx").on(table.verificationStatus),
    index("organizations_discipline_idx").on(table.disciplineId),
  ],
);

export const organizationMembers = sqliteTable(
  "organization_members",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "admin", "recruiter", "viewer"] }).notNull(),
    acceptedAt: text("accepted_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("organization_members_unique").on(table.organizationId, table.userId),
    index("organization_members_user_idx").on(table.userId),
  ],
);

export const organizationMemberEvents = sqliteTable(
  "organization_member_events",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id),
    memberUserId: text("member_user_id").references(() => users.id),
    actorUserId: text("actor_user_id")
      .notNull()
      .references(() => users.id),
    eventType: text("event_type", {
      enum: [
        "owner_created",
        "invite_created",
        "invite_accepted",
        "join_approved",
        "role_changed",
        "member_removed",
        "ownership_transferred",
      ],
    }).notNull(),
    fromRole: text("from_role", { enum: ["owner", "admin", "recruiter", "viewer"] }),
    toRole: text("to_role", { enum: ["owner", "admin", "recruiter", "viewer"] }),
    reason: text("reason"),
    metadataJson: text("metadata_json").notNull().default("{}"),
    ...timestamps,
  },
  (table) => [
    index("organization_member_events_org_idx").on(table.organizationId, table.createdAt),
    index("organization_member_events_member_idx").on(table.memberUserId, table.createdAt),
  ],
);

export const organizationJoinRequests = sqliteTable(
  "organization_join_requests",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    requesterUserId: text("requester_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    requestedRole: text("requested_role", { enum: ["recruiter", "viewer"] })
      .notNull()
      .default("recruiter"),
    message: text("message").notNull(),
    status: text("status", {
      enum: ["pending", "approved", "rejected", "withdrawn"],
    })
      .notNull()
      .default("pending"),
    reviewedByUserId: text("reviewed_by_user_id").references(() => users.id),
    reviewReason: text("review_reason"),
    reviewedAt: text("reviewed_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("organization_join_requests_pending_unique")
      .on(table.organizationId, table.requesterUserId)
      .where(sql`${table.status} = 'pending'`),
    index("organization_join_requests_org_status_idx").on(
      table.organizationId,
      table.status,
      table.createdAt,
    ),
    index("organization_join_requests_user_idx").on(table.requesterUserId, table.status),
  ],
);

export const organizationInvites = sqliteTable(
  "organization_invites",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role", { enum: ["admin", "recruiter", "viewer"] }).notNull(),
    tokenHash: text("token_hash").notNull(),
    invitedByUserId: text("invited_by_user_id")
      .notNull()
      .references(() => users.id),
    expiresAt: text("expires_at").notNull(),
    acceptedAt: text("accepted_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("organization_invites_hash_unique").on(table.tokenHash),
    index("organization_invites_org_email_idx").on(table.organizationId, table.email),
  ],
);

export const organizationVerificationRequests = sqliteTable(
  "organization_verification_requests",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    submittedByUserId: text("submitted_by_user_id")
      .notNull()
      .references(() => users.id),
    status: text("status", {
      enum: ["pending", "needs_information", "approved", "rejected", "withdrawn"],
    })
      .notNull()
      .default("pending"),
    registrationInfo: text("registration_info"),
    reviewerReason: text("reviewer_reason"),
    reviewedByUserId: text("reviewed_by_user_id").references(() => users.id),
    submittedAt: text("submitted_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    reviewedAt: text("reviewed_at"),
    ...timestamps,
  },
  (table) => [
    index("org_verification_status_idx").on(table.status, table.submittedAt),
    index("org_verification_org_idx").on(table.organizationId),
  ],
);

export const organizationVerificationDocuments = sqliteTable(
  "organization_verification_documents",
  {
    id: text("id").primaryKey(),
    requestId: text("request_id")
      .notNull()
      .references(() => organizationVerificationRequests.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    uploadedByUserId: text("uploaded_by_user_id")
      .notNull()
      .references(() => users.id),
    ...timestamps,
  },
  (table) => [index("verification_documents_request_idx").on(table.requestId)],
);

export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    language: text("language").notNull().default("zh-CN"),
    functionId: text("function_id")
      .notNull()
      .references(() => jobFunctions.id),
    employmentType: text("employment_type").notNull(),
    experienceLevel: text("experience_level").notNull(),
    vacancyCount: integer("vacancy_count").notNull().default(1),
    country: text("country").notNull(),
    city: text("city"),
    address: text("address"),
    isAddressPublic: integer("is_address_public", { mode: "boolean" })
      .notNull()
      .default(false),
    workMode: text("work_mode", { enum: ["onsite", "hybrid", "remote"] }).notNull(),
    remoteRegionsJson: text("remote_regions_json").notNull().default("[]"),
    weeklyHours: real("weekly_hours"),
    salaryMin: real("salary_min"),
    salaryMax: real("salary_max"),
    currency: text("currency"),
    payPeriod: text("pay_period", { enum: ["hour", "month", "year", "project"] }),
    benefits: text("benefits"),
    contractStartDate: text("contract_start_date"),
    contractEndDate: text("contract_end_date"),
    expectedStartDate: text("expected_start_date"),
    publishedAt: text("published_at"),
    applicationDeadline: text("application_deadline").notNull(),
    summary: text("summary").notNull(),
    responsibilities: text("responsibilities").notNull(),
    requirements: text("requirements").notNull(),
    preferredQualifications: text("preferred_qualifications"),
    skillsJson: text("skills_json").notNull().default("[]"),
    applicationMethod: text("application_method", {
      enum: ["internal", "external_url", "email"],
    }).notNull(),
    externalApplicationUrl: text("external_application_url"),
    applicationEmail: text("application_email"),
    contactName: text("contact_name"),
    isContactPublic: integer("is_contact_public", { mode: "boolean" })
      .notNull()
      .default(false),
    hiringProcess: text("hiring_process"),
    visaSupport: integer("visa_support", { mode: "boolean" }).notNull().default(false),
    accessibilitySupport: text("accessibility_support"),
    ediStatement: text("edi_statement"),
    status: text("status", {
      enum: [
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
      ],
    })
      .notNull()
      .default("draft"),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    closedReason: text("closed_reason"),
    expiresAt: text("expires_at"),
    deletedAt: text("deleted_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("jobs_slug_unique").on(table.slug),
    index("jobs_public_search_idx").on(table.status, table.publishedAt, table.applicationDeadline),
    index("jobs_org_status_idx").on(table.organizationId, table.status),
    index("jobs_function_idx").on(table.functionId),
    index("jobs_location_mode_idx").on(table.country, table.city, table.workMode),
    index("jobs_salary_idx").on(table.currency, table.payPeriod, table.salaryMin, table.salaryMax),
    check("jobs_salary_order_check", sql`${table.salaryMin} IS NULL OR ${table.salaryMax} IS NULL OR ${table.salaryMin} <= ${table.salaryMax}`),
    check(
      "jobs_published_salary_check",
      sql`${table.status} NOT IN ('published','scheduled') OR (${table.salaryMin} IS NOT NULL AND ${table.salaryMax} IS NOT NULL AND ${table.currency} IS NOT NULL AND ${table.payPeriod} IS NOT NULL)`,
    ),
  ],
);

export const jobDisciplines = sqliteTable(
  "job_disciplines",
  {
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    disciplineId: text("discipline_id")
      .notNull()
      .references(() => disciplines.id),
  },
  (table) => [
    primaryKey({ columns: [table.jobId, table.disciplineId] }),
    index("job_disciplines_discipline_idx").on(table.disciplineId),
  ],
);

export const tags = sqliteTable(
  "tags",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    nameZh: text("name_zh").notNull(),
    nameEn: text("name_en").notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("tags_slug_unique").on(table.slug)],
);

export const jobTags = sqliteTable(
  "job_tags",
  {
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id),
  },
  (table) => [
    primaryKey({ columns: [table.jobId, table.tagId] }),
    index("job_tags_tag_idx").on(table.tagId),
  ],
);

export const screeningQuestions = sqliteTable(
  "screening_questions",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    prompt: text("prompt").notNull(),
    responseType: text("response_type", { enum: ["short_text", "long_text", "yes_no"] }).notNull(),
    isRequired: integer("is_required", { mode: "boolean" }).notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    isCompliant: integer("is_compliant", { mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [index("screening_questions_job_idx").on(table.jobId, table.sortOrder)],
);

export const jobStatusEvents = sqliteTable(
  "job_status_events",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    actorUserId: text("actor_user_id").references(() => users.id),
    reason: text("reason"),
    ...timestamps,
  },
  (table) => [index("job_status_events_job_idx").on(table.jobId, table.createdAt)],
);

export const jobFormAutosaves = sqliteTable(
  "job_form_autosaves",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    payloadJson: text("payload_json").notNull().default("{}"),
    ...timestamps,
  },
  (table) => [index("job_form_autosaves_org_idx").on(table.organizationId)],
);

export const resumes = sqliteTable(
  "resumes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    storageKey: text("storage_key").notNull(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
    deletedAt: text("deleted_at"),
    ...timestamps,
  },
  (table) => [
    index("resumes_user_idx").on(table.userId, table.isDefault),
    uniqueIndex("resumes_one_default_per_user")
      .on(table.userId)
      .where(sql`${table.isDefault} = 1 AND ${table.deletedAt} IS NULL`),
  ],
);

export const portfolioItems = sqliteTable(
  "portfolio_items",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    role: text("role"),
    year: integer("year"),
    description: text("description"),
    skillsJson: text("skills_json").notNull().default("[]"),
    imageKeysJson: text("image_keys_json").notNull().default("[]"),
    videoUrl: text("video_url"),
    externalUrl: text("external_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (table) => [index("portfolio_items_user_sort_idx").on(table.userId, table.sortOrder)],
);

export const savedJobs = sqliteTable(
  "saved_jobs",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.jobId] }),
    index("saved_jobs_job_idx").on(table.jobId),
  ],
);

export const savedSearches = sqliteTable(
  "saved_searches",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    queryJson: text("query_json").notNull(),
    ...timestamps,
  },
  (table) => [index("saved_searches_user_idx").on(table.userId)],
);

export const jobAlerts = sqliteTable(
  "job_alerts",
  {
    id: text("id").primaryKey(),
    savedSearchId: text("saved_search_id")
      .notNull()
      .references(() => savedSearches.id, { onDelete: "cascade" }),
    frequency: text("frequency", { enum: ["daily", "weekly"] }).notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    lastSentAt: text("last_sent_at"),
    nextRunAt: text("next_run_at"),
    ...timestamps,
  },
  (table) => [index("job_alerts_due_idx").on(table.isActive, table.nextRunAt)],
);

export const applications = sqliteTable(
  "applications",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id),
    seekerUserId: text("seeker_user_id")
      .notNull()
      .references(() => users.id),
    resumeId: text("resume_id").references(() => resumes.id),
    coverLetter: text("cover_letter"),
    status: text("status", { enum: ["draft", "submitted", "withdrawn"] })
      .notNull()
      .default("draft"),
    stage: text("stage", {
      enum: ["new", "reviewing", "shortlisted", "interview", "offer", "hired", "rejected", "withdrawn"],
    })
      .notNull()
      .default("new"),
    submittedAt: text("submitted_at"),
    withdrawnAt: text("withdrawn_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("applications_seeker_job_unique").on(table.seekerUserId, table.jobId),
    index("applications_job_stage_idx").on(table.jobId, table.stage),
    index("applications_seeker_status_idx").on(table.seekerUserId, table.status),
  ],
);

export const applicationAnswers = sqliteTable(
  "application_answers",
  {
    id: text("id").primaryKey(),
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => screeningQuestions.id),
    answer: text("answer").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("application_answers_unique").on(table.applicationId, table.questionId),
  ],
);

export const applicationEvents = sqliteTable(
  "application_events",
  {
    id: text("id").primaryKey(),
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    actorUserId: text("actor_user_id").references(() => users.id),
    visibleToSeeker: integer("visible_to_seeker", { mode: "boolean" })
      .notNull()
      .default(true),
    metadataJson: text("metadata_json").notNull().default("{}"),
    ...timestamps,
  },
  (table) => [index("application_events_app_idx").on(table.applicationId, table.createdAt)],
);

export const recruiterNotes = sqliteTable(
  "recruiter_notes",
  {
    id: text("id").primaryKey(),
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    authorUserId: text("author_user_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    ...timestamps,
  },
  (table) => [index("recruiter_notes_app_idx").on(table.applicationId, table.createdAt)],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    actionUrl: text("action_url"),
    readAt: text("read_at"),
    idempotencyKey: text("idempotency_key"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("notifications_idempotency_unique").on(table.idempotencyKey),
    index("notifications_user_read_idx").on(table.userId, table.readAt),
  ],
);

export const emailPreferences = sqliteTable("email_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  applicationUpdates: integer("application_updates", { mode: "boolean" })
    .notNull()
    .default(true),
  jobAlerts: integer("job_alerts", { mode: "boolean" }).notNull().default(true),
  productNews: integer("product_news", { mode: "boolean" }).notNull().default(false),
  unsubscribedAllAt: text("unsubscribed_all_at"),
  ...timestamps,
});

export const reports = sqliteTable(
  "reports",
  {
    id: text("id").primaryKey(),
    reporterUserId: text("reporter_user_id").references(() => users.id),
    targetType: text("target_type", { enum: ["job", "organization", "user"] }).notNull(),
    targetId: text("target_id").notNull(),
    reasonCode: text("reason_code").notNull(),
    details: text("details").notNull(),
    status: text("status", { enum: ["open", "reviewing", "resolved", "dismissed", "appealed"] })
      .notNull()
      .default("open"),
    ...timestamps,
  },
  (table) => [index("reports_status_created_idx").on(table.status, table.createdAt)],
);

export const moderationCases = sqliteTable(
  "moderation_cases",
  {
    id: text("id").primaryKey(),
    targetType: text("target_type", { enum: ["job", "organization", "report", "user"] }).notNull(),
    targetId: text("target_id").notNull(),
    status: text("status", { enum: ["open", "in_review", "approved", "changes_requested", "rejected", "suspended", "appealed", "closed"] })
      .notNull()
      .default("open"),
    riskFlagsJson: text("risk_flags_json").notNull().default("[]"),
    assignedToUserId: text("assigned_to_user_id").references(() => users.id),
    openedByUserId: text("opened_by_user_id").references(() => users.id),
    resolutionReason: text("resolution_reason"),
    resolvedAt: text("resolved_at"),
    ...timestamps,
  },
  (table) => [
    index("moderation_cases_queue_idx").on(table.status, table.createdAt),
    index("moderation_cases_target_idx").on(table.targetType, table.targetId),
  ],
);

export const moderationEvents = sqliteTable(
  "moderation_events",
  {
    id: text("id").primaryKey(),
    caseId: text("case_id")
      .notNull()
      .references(() => moderationCases.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id")
      .notNull()
      .references(() => users.id),
    action: text("action").notNull(),
    reason: text("reason").notNull(),
    metadataJson: text("metadata_json").notNull().default("{}"),
    ...timestamps,
  },
  (table) => [index("moderation_events_case_idx").on(table.caseId, table.createdAt)],
);

export const featuredPlacements = sqliteTable(
  "featured_placements",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    startsAt: text("starts_at").notNull(),
    endsAt: text("ends_at").notNull(),
    orderId: text("order_id"),
    status: text("status", { enum: ["scheduled", "active", "ended", "cancelled"] }).notNull(),
    ...timestamps,
  },
  (table) => [index("featured_active_idx").on(table.status, table.startsAt, table.endsAt)],
);

export const commerceProducts = sqliteTable(
  "commerce_products",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    nameZh: text("name_zh").notNull(),
    nameEn: text("name_en").notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    featuredDays: integer("featured_days"),
    jobCredits: integer("job_credits"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
    ...timestamps,
  },
  (table) => [uniqueIndex("commerce_products_code_unique").on(table.code)],
);

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").references(() => organizations.id),
    purchaserUserId: text("purchaser_user_id")
      .notNull()
      .references(() => users.id),
    productId: text("product_id")
      .notNull()
      .references(() => commerceProducts.id),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    taxAmount: integer("tax_amount").notNull().default(0),
    status: text("status", { enum: ["pending", "paid", "failed", "refunded", "partially_refunded"] })
      .notNull()
      .default("pending"),
    providerCheckoutId: text("provider_checkout_id"),
    receiptUrl: text("receipt_url"),
    invoiceMetadataJson: text("invoice_metadata_json").notNull().default("{}"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("orders_provider_checkout_unique").on(table.providerCheckoutId),
    index("orders_org_status_idx").on(table.organizationId, table.status),
  ],
);

export const payments = sqliteTable(
  "payments",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    providerPaymentId: text("provider_payment_id").notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    status: text("status", { enum: ["pending", "succeeded", "failed", "refunded", "partially_refunded"] }).notNull(),
    refundAmount: integer("refund_amount").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("payments_provider_id_unique").on(table.providerPaymentId),
    index("payments_order_idx").on(table.orderId),
  ],
);

export const webhookEvents = sqliteTable(
  "webhook_events",
  {
    id: text("id").primaryKey(),
    provider: text("provider").notNull(),
    providerEventId: text("provider_event_id").notNull(),
    eventType: text("event_type").notNull(),
    payloadHash: text("payload_hash").notNull(),
    processedAt: text("processed_at"),
    status: text("status", { enum: ["received", "processed", "failed"] }).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("webhook_provider_event_unique").on(table.provider, table.providerEventId)],
);

export const resources = sqliteTable(
  "resources",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    titleZh: text("title_zh").notNull(),
    titleEn: text("title_en").notNull(),
    excerptZh: text("excerpt_zh").notNull(),
    excerptEn: text("excerpt_en").notNull(),
    bodyZh: text("body_zh").notNull(),
    bodyEn: text("body_en").notNull(),
    authorName: text("author_name").notNull(),
    status: text("status", { enum: ["draft", "published", "archived"] }).notNull(),
    publishedAt: text("published_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("resources_slug_unique").on(table.slug),
    index("resources_status_date_idx").on(table.status, table.publishedAt),
  ],
);

export const opportunityListings = sqliteTable(
  "opportunity_listings",
  {
    id: text("id").primaryKey(),
    type: text("type", { enum: ["volunteer", "artist_call", "residency", "open_call", "training", "event"] }).notNull(),
    title: text("title").notNull(),
    organizationId: text("organization_id").references(() => organizations.id),
    status: text("status", { enum: ["draft", "submitted", "published", "closed", "archived"] }).notNull(),
    featureEnabled: integer("feature_enabled", { mode: "boolean" }).notNull().default(false),
    ...timestamps,
  },
  (table) => [index("opportunities_type_status_idx").on(table.type, table.status)],
);

export const featureFlags = sqliteTable("feature_flags", {
  key: text("key").primaryKey(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
  configJson: text("config_json").notNull().default("{}"),
  ...timestamps,
});

export const rateLimits = sqliteTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    action: text("action").notNull(),
    windowStart: text("window_start").notNull(),
    count: integer("count").notNull().default(1),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.key, table.action, table.windowStart] }),
    index("rate_limits_window_idx").on(table.windowStart),
  ],
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorUserId: text("actor_user_id").references(() => users.id),
    actorType: text("actor_type", { enum: ["user", "system", "webhook"] }).notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    organizationId: text("organization_id").references(() => organizations.id),
    requestId: text("request_id"),
    ipHash: text("ip_hash"),
    metadataJson: text("metadata_json").notNull().default("{}"),
    ...timestamps,
  },
  (table) => [
    index("audit_logs_target_idx").on(table.targetType, table.targetId, table.createdAt),
    index("audit_logs_actor_idx").on(table.actorUserId, table.createdAt),
    index("audit_logs_org_idx").on(table.organizationId, table.createdAt),
  ],
);
