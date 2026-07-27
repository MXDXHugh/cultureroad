import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL("../../drizzle/0001_whole_manta.sql", import.meta.url),
  "utf8",
);
const stateGuards = readFileSync(
  new URL("../../drizzle/0004_state_guards.sql", import.meta.url),
  "utf8",
);

describe("数据库最小权限与不变量迁移", () => {
  it("在数据库层阻止未验证组织发布和过期职位提交", () => {
    expect(migration).toContain("published_job_requires_verified_organization");
    expect(migration).toContain("published_job_deadline_invalid");
    expect(migration).toContain("application_job_not_accepting");
  });

  it("在数据库层校验申请简历属于当前求职者", () => {
    expect(migration).toContain("application_resume_not_owned");
    expect(migration).toContain("r.user_id = NEW.seeker_user_id");
  });

  it("审核、申请、成员与职位事件均为追加写", () => {
    for (const table of [
      "job_status_events",
      "application_events",
      "moderation_events",
      "organization_member_events",
      "audit_logs",
    ]) {
      expect(migration).toContain(`${table}_append_only_update`);
      expect(migration).toContain(`${table}_append_only_delete`);
    }
  });

  it("每位求职者只有一个默认的未删除简历", () => {
    expect(migration).toContain("resumes_one_default_per_user");
    expect(migration).toContain("WHERE \"resumes\".\"is_default\" = 1");
  });

  it("数据库拒绝非法职位、组织、成员和申请状态", () => {
    expect(stateGuards).toContain("invalid_job_status");
    expect(stateGuards).toContain("invalid_organization_verification_status");
    expect(stateGuards).toContain("invalid_organization_member_role");
    expect(stateGuards).toContain("invalid_application_state");
    expect(stateGuards).toContain("published_job_positive_salary_required");
  });
});
