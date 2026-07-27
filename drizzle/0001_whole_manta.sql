CREATE TABLE `organization_member_events` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`member_user_id` text,
	`actor_user_id` text NOT NULL,
	`event_type` text NOT NULL,
	`from_role` text,
	`to_role` text,
	`reason` text,
	`metadata_json` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`member_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `organization_member_events_org_idx` ON `organization_member_events` (`organization_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `organization_member_events_member_idx` ON `organization_member_events` (`member_user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `resumes_one_default_per_user` ON `resumes` (`user_id`) WHERE "resumes"."is_default" = 1 AND "resumes"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE TRIGGER `jobs_publish_guard_insert`
BEFORE INSERT ON `jobs`
WHEN NEW.status IN ('published', 'scheduled')
BEGIN
  SELECT CASE WHEN NEW.salary_min IS NULL OR NEW.salary_max IS NULL
    OR NEW.currency IS NULL OR NEW.pay_period IS NULL
    THEN RAISE(ABORT, 'published_job_salary_required') END;
  SELECT CASE WHEN datetime(NEW.application_deadline) <= datetime(COALESCE(NEW.published_at, CURRENT_TIMESTAMP))
    THEN RAISE(ABORT, 'published_job_deadline_invalid') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM organizations o
    WHERE o.id = NEW.organization_id AND o.verification_status = 'verified'
      AND o.deleted_at IS NULL
  ) THEN RAISE(ABORT, 'published_job_requires_verified_organization') END;
END;
--> statement-breakpoint
CREATE TRIGGER `jobs_publish_guard_update`
BEFORE UPDATE OF status, salary_min, salary_max, currency, pay_period,
  application_deadline, published_at, organization_id ON `jobs`
WHEN NEW.status IN ('published', 'scheduled')
BEGIN
  SELECT CASE WHEN NEW.salary_min IS NULL OR NEW.salary_max IS NULL
    OR NEW.currency IS NULL OR NEW.pay_period IS NULL
    THEN RAISE(ABORT, 'published_job_salary_required') END;
  SELECT CASE WHEN datetime(NEW.application_deadline) <= datetime(COALESCE(NEW.published_at, CURRENT_TIMESTAMP))
    THEN RAISE(ABORT, 'published_job_deadline_invalid') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM organizations o
    WHERE o.id = NEW.organization_id AND o.verification_status = 'verified'
      AND o.deleted_at IS NULL
  ) THEN RAISE(ABORT, 'published_job_requires_verified_organization') END;
END;
--> statement-breakpoint
CREATE TRIGGER `applications_private_data_guard_insert`
BEFORE INSERT ON `applications`
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = NEW.seeker_user_id AND u.role = 'seeker' AND u.status = 'active'
  ) THEN RAISE(ABORT, 'application_requires_active_seeker') END;
  SELECT CASE WHEN NEW.resume_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM resumes r
    WHERE r.id = NEW.resume_id AND r.user_id = NEW.seeker_user_id AND r.deleted_at IS NULL
  ) THEN RAISE(ABORT, 'application_resume_not_owned') END;
  SELECT CASE WHEN NEW.status = 'submitted' AND NOT EXISTS (
    SELECT 1 FROM jobs j
    WHERE j.id = NEW.job_id AND j.status = 'published'
      AND j.application_method = 'internal'
      AND datetime(j.application_deadline) > datetime('now')
  ) THEN RAISE(ABORT, 'application_job_not_accepting') END;
END;
--> statement-breakpoint
CREATE TRIGGER `applications_private_data_guard_update`
BEFORE UPDATE OF status, resume_id, seeker_user_id, job_id ON `applications`
BEGIN
  SELECT CASE WHEN NEW.resume_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM resumes r
    WHERE r.id = NEW.resume_id AND r.user_id = NEW.seeker_user_id AND r.deleted_at IS NULL
  ) THEN RAISE(ABORT, 'application_resume_not_owned') END;
  SELECT CASE WHEN NEW.status = 'submitted' AND NOT EXISTS (
    SELECT 1 FROM jobs j
    WHERE j.id = NEW.job_id AND j.status = 'published'
      AND j.application_method = 'internal'
      AND datetime(j.application_deadline) > datetime('now')
  ) THEN RAISE(ABORT, 'application_job_not_accepting') END;
END;
--> statement-breakpoint
CREATE TRIGGER `organization_members_keep_owner_update`
BEFORE UPDATE OF role ON `organization_members`
WHEN OLD.role = 'owner' AND NEW.role <> 'owner'
  AND (SELECT COUNT(*) FROM organization_members
       WHERE organization_id = OLD.organization_id AND role = 'owner'
         AND accepted_at IS NOT NULL) <= 1
BEGIN
  SELECT RAISE(ABORT, 'organization_requires_owner');
END;
--> statement-breakpoint
CREATE TRIGGER `organization_members_keep_owner_delete`
BEFORE DELETE ON `organization_members`
WHEN OLD.role = 'owner'
  AND (SELECT COUNT(*) FROM organization_members
       WHERE organization_id = OLD.organization_id AND role = 'owner'
         AND accepted_at IS NOT NULL) <= 1
BEGIN
  SELECT RAISE(ABORT, 'organization_requires_owner');
END;
--> statement-breakpoint
CREATE TRIGGER `job_status_events_append_only_update`
BEFORE UPDATE ON `job_status_events`
BEGIN SELECT RAISE(ABORT, 'job_status_events_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `job_status_events_append_only_delete`
BEFORE DELETE ON `job_status_events`
BEGIN SELECT RAISE(ABORT, 'job_status_events_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `application_events_append_only_update`
BEFORE UPDATE ON `application_events`
BEGIN SELECT RAISE(ABORT, 'application_events_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `application_events_append_only_delete`
BEFORE DELETE ON `application_events`
BEGIN SELECT RAISE(ABORT, 'application_events_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `moderation_events_append_only_update`
BEFORE UPDATE ON `moderation_events`
BEGIN SELECT RAISE(ABORT, 'moderation_events_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `moderation_events_append_only_delete`
BEFORE DELETE ON `moderation_events`
BEGIN SELECT RAISE(ABORT, 'moderation_events_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `organization_member_events_append_only_update`
BEFORE UPDATE ON `organization_member_events`
BEGIN SELECT RAISE(ABORT, 'organization_member_events_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `organization_member_events_append_only_delete`
BEFORE DELETE ON `organization_member_events`
BEGIN SELECT RAISE(ABORT, 'organization_member_events_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `audit_logs_append_only_update`
BEFORE UPDATE ON `audit_logs`
BEGIN SELECT RAISE(ABORT, 'audit_logs_append_only'); END;
--> statement-breakpoint
CREATE TRIGGER `audit_logs_append_only_delete`
BEFORE DELETE ON `audit_logs`
BEGIN SELECT RAISE(ABORT, 'audit_logs_append_only'); END;
