-- Keep each trigger on one physical line for D1 deployment migration compatibility.
CREATE TRIGGER `jobs_status_guard_insert` BEFORE INSERT ON `jobs` WHEN NEW.status NOT IN ('draft','submitted','under_review','changes_requested','approved','scheduled','published','paused','closed','expired','archived','rejected','suspended') BEGIN SELECT RAISE(ABORT, 'invalid_job_status'); END;
--> statement-breakpoint
CREATE TRIGGER `jobs_status_guard_update` BEFORE UPDATE OF status ON `jobs` WHEN NEW.status NOT IN ('draft','submitted','under_review','changes_requested','approved','scheduled','published','paused','closed','expired','archived','rejected','suspended') BEGIN SELECT RAISE(ABORT, 'invalid_job_status'); END;
--> statement-breakpoint
CREATE TRIGGER `jobs_positive_salary_guard_insert` BEFORE INSERT ON `jobs` WHEN NEW.status IN ('published','scheduled') AND (NEW.salary_min <= 0 OR NEW.salary_max <= 0 OR NEW.salary_min > NEW.salary_max) BEGIN SELECT RAISE(ABORT, 'published_job_positive_salary_required'); END;
--> statement-breakpoint
CREATE TRIGGER `jobs_positive_salary_guard_update` BEFORE UPDATE OF status, salary_min, salary_max ON `jobs` WHEN NEW.status IN ('published','scheduled') AND (NEW.salary_min <= 0 OR NEW.salary_max <= 0 OR NEW.salary_min > NEW.salary_max) BEGIN SELECT RAISE(ABORT, 'published_job_positive_salary_required'); END;
--> statement-breakpoint
CREATE TRIGGER `organizations_status_guard_insert` BEFORE INSERT ON `organizations` WHEN NEW.verification_status NOT IN ('not_submitted','pending','needs_information','verified','rejected','suspended') BEGIN SELECT RAISE(ABORT, 'invalid_organization_verification_status'); END;
--> statement-breakpoint
CREATE TRIGGER `organizations_status_guard_update` BEFORE UPDATE OF verification_status ON `organizations` WHEN NEW.verification_status NOT IN ('not_submitted','pending','needs_information','verified','rejected','suspended') BEGIN SELECT RAISE(ABORT, 'invalid_organization_verification_status'); END;
--> statement-breakpoint
CREATE TRIGGER `organization_members_role_guard_insert` BEFORE INSERT ON `organization_members` WHEN NEW.role NOT IN ('owner','admin','recruiter','viewer') BEGIN SELECT RAISE(ABORT, 'invalid_organization_member_role'); END;
--> statement-breakpoint
CREATE TRIGGER `organization_members_role_guard_update` BEFORE UPDATE OF role ON `organization_members` WHEN NEW.role NOT IN ('owner','admin','recruiter','viewer') BEGIN SELECT RAISE(ABORT, 'invalid_organization_member_role'); END;
--> statement-breakpoint
CREATE TRIGGER `applications_state_guard_insert` BEFORE INSERT ON `applications` WHEN NEW.status NOT IN ('draft','submitted','withdrawn') OR NEW.stage NOT IN ('new','reviewing','shortlisted','interview','offer','hired','rejected','withdrawn') BEGIN SELECT RAISE(ABORT, 'invalid_application_state'); END;
--> statement-breakpoint
CREATE TRIGGER `applications_state_guard_update` BEFORE UPDATE OF status, stage ON `applications` WHEN NEW.status NOT IN ('draft','submitted','withdrawn') OR NEW.stage NOT IN ('new','reviewing','shortlisted','interview','offer','hired','rejected','withdrawn') BEGIN SELECT RAISE(ABORT, 'invalid_application_state'); END;
