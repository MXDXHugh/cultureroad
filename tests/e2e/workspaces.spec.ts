import { expect, test } from "@playwright/test";

async function enterRole(page: import("@playwright/test").Page, role: "seeker" | "recruiter" | "admin") {
  await page.goto("/dev/access");
  await page.locator(`form:has(input[name="role"][value="${role}"]) button`).click();
}

test("三套工作台由服务端角色保护，并提供返回公共市场的路径", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");

  const seekerContext = await browser.newContext();
  const seekerPage = await seekerContext.newPage();
  await enterRole(seekerPage, "seeker");
  await expect(seekerPage).toHaveURL(/\/dashboard\/seeker$/);
  await seekerPage.goto("/dashboard/admin");
  await expect(seekerPage).toHaveURL(/\/forbidden$/);
  await seekerContext.close();

  const recruiterContext = await browser.newContext();
  const recruiterPage = await recruiterContext.newPage();
  await enterRole(recruiterPage, "recruiter");
  await expect(recruiterPage).toHaveURL(/\/dashboard\/recruiter$/);
  await expect(recruiterPage.getByRole("link", { name: /职位管理/ })).toBeVisible();
  await expect(recruiterPage.getByRole("link", { name: /返回公共职位市场/ })).toBeVisible();
  await recruiterContext.close();

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await enterRole(adminPage, "admin");
  await expect(adminPage).toHaveURL(/\/dashboard\/admin$/);
  await expect(adminPage.getByRole("heading", { name: "人工审核与平台治理" })).toBeVisible();
  await expect(adminPage.getByRole("link", { name: /审计日志/ })).toBeVisible();
  await adminContext.close();
});

test("招聘职位向导会把未提交内容自动保存到服务器并在刷新后恢复", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await enterRole(page, "recruiter");
  await page.goto("/dashboard/recruiter/jobs/new");
  const title = `E2E autosave ${Date.now()}`;
  await page.getByLabel("职位标题").fill(title);
  await expect(page.getByRole("status")).toContainText("草稿已自动保存", { timeout: 10_000 });
  await page.reload();
  await expect(page.getByLabel("职位标题")).toHaveValue(title);
  await expect(page.getByRole("status")).toContainText("已恢复最近一次服务器草稿");
});
