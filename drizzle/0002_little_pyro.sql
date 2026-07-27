CREATE TABLE `organization_join_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`requester_user_id` text NOT NULL,
	`requested_role` text DEFAULT 'recruiter' NOT NULL,
	`message` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`reviewed_by_user_id` text,
	`review_reason` text,
	`reviewed_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`requester_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reviewed_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `organization_join_requests_pending_unique` ON `organization_join_requests` (`organization_id`,`requester_user_id`) WHERE "organization_join_requests"."status" = 'pending';--> statement-breakpoint
CREATE INDEX `organization_join_requests_org_status_idx` ON `organization_join_requests` (`organization_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `organization_join_requests_user_idx` ON `organization_join_requests` (`requester_user_id`,`status`);