import { describe, expect, it } from "vitest";
import { registrationSchema } from "../../domain/auth";
import { hasOrganizationPermission } from "../../domain/permissions";
import { hashPassword, verifyPassword } from "../../lib/crypto";

describe("认证与组织权限", () => {
  it("公开注册只接受求职者或招聘方，且要求强密码", () => {
    const valid = registrationSchema.safeParse({
      displayName: "林岚",
      email: "linlan@example.test",
      password: "MuseumWork2026",
      role: "seeker",
      terms: "on",
    });
    expect(valid.success).toBe(true);

    const admin = registrationSchema.safeParse({
      displayName: "管理员",
      email: "admin@example.test",
      password: "MuseumWork2026",
      role: "admin",
      terms: "on",
    });
    expect(admin.success).toBe(false);
  });

  it("PBKDF2 密码哈希可验证且不保存明文", async () => {
    const encoded = await hashPassword("MuseumWork2026");
    expect(encoded).not.toContain("MuseumWork2026");
    await expect(verifyPassword("MuseumWork2026", encoded)).resolves.toBe(true);
    await expect(verifyPassword("WrongPassword2026", encoded)).resolves.toBe(false);
  });

  it("Viewer 可读取但不能改动申请，Owner 可以管理团队", () => {
    expect(hasOrganizationPermission("viewer", "viewApplications")).toBe(true);
    expect(hasOrganizationPermission("viewer", "manageApplications")).toBe(false);
    expect(hasOrganizationPermission("owner", "inviteMembers")).toBe(true);
    expect(hasOrganizationPermission("recruiter", "transferOwnership")).toBe(false);
  });
});
