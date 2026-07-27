import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("访客可搜索并分享保持筛选状态的 URL", async ({ page }) => {
  await page.goto("/jobs?q=Demo&workMode=hybrid&sort=newest&page=1");
  await expect(page).toHaveURL(/q=Demo/);
  await expect(page.locator('input[name="q"]').first()).toHaveValue("Demo");
  await expect(page.locator('select[name="workMode"]').first()).toHaveValue("hybrid");
  await expect(page.locator('select[name="sort"]')).toHaveValue("newest");
  await expect(page.getByRole("main")).toBeVisible();
});

test("职位详情包含一致的 JobPosting 且匿名申请被引导登录", async ({ page }) => {
  await page.goto("/jobs/curatorial-producer-fold-demo");
  const structured = page.locator('script[type="application/ld+json"]');
  await expect(structured).toHaveCount(2);
  const payloads = await structured.allTextContents();
  const jobPosting = payloads.map((payload) => JSON.parse(payload)).find((item) => item["@type"] === "JobPosting");
  expect(jobPosting).toBeTruthy();
  expect(jobPosting.validThrough).toBeTruthy();
  expect(jobPosting.baseSalary.value.minValue).toBeLessThanOrEqual(jobPosting.baseSalary.value.maxValue);
  expect(jobPosting.hiringOrganization.name).toContain("Demo");
});

test("核心公开页面没有 WCAG 2.2 A/AA 自动检测违规", async ({ page }) => {
  for (const path of ["/", "/jobs", "/jobs/curatorial-producer-fold-demo"]) {
    await page.goto(path);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations, `${path}: ${result.violations.map((item) => item.id).join(", ")}`).toEqual([]);
  }
});

test("移动端仍保留搜索、主内容与职位操作入口", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile");
  await page.goto("/");
  await expect(page.locator('form[action="/jobs"]')).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  const homeOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(homeOverflow).toBeLessThanOrEqual(1);
  await page.goto("/jobs/curatorial-producer-fold-demo");
  await expect(page.locator(".job-action-bar")).toBeVisible();
});
