import { expect, test } from "@playwright/test";

test.describe.configure({ retries: 0 });

test("邮箱注册、验证、登录与密码重置形成真实闭环", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  const marker = Date.now();
  const email = `e2e-auth-${marker}@example.test`;
  const firstPassword = "CulturePath2026A";
  const nextPassword = "CulturePath2026B";

  await page.goto("/auth/register?role=seeker");
  await page.getByLabel("姓名").fill(`E2E 求职者 ${marker}`);
  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill(firstPassword);
  await page.getByRole("checkbox", { name: /我已阅读并同意/ }).check();
  await page.getByRole("button", { name: "创建账户" }).click();
  await expect(page).toHaveURL(/\/auth\/check-email/);
  await page.getByRole("link", { name: "打开本地开发验证链接" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in\?verified=1/);

  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill(firstPassword);
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL(/\/dashboard\/seeker$/);

  await page.goto("/auth/forgot-password");
  await page.getByLabel("邮箱").fill(email);
  await page.getByRole("button", { name: "发送重置链接" }).click();
  await expect(page).toHaveURL(/sent=1/);
  await page.getByRole("link", { name: "打开本地开发重置链接" }).click();
  await page.getByLabel("新密码").fill(nextPassword);
  await page.getByLabel("确认密码").fill(nextPassword);
  await page.getByRole("button", { name: "更新密码" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in\?reset=1/);

  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill(nextPassword);
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL(/\/dashboard\/seeker$/);
});
