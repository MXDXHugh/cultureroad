import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("求职者可通过 UI 完成档案、私有简历和组合搜索提醒", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  const marker = String(Date.now());

  await page.goto("/dev/access");
  await page.getByRole("heading", { name: "求职者 Demo" }).locator("..").getByRole("button").click();
  await expect(page).toHaveURL(/\/dashboard\/seeker$/);

  await page.goto("/dashboard/seeker/profile");
  await page.getByLabel("职业标题").fill(`文化项目制作人 ${marker}`);
  await page.getByLabel("个人简介").fill(
    "我专注于研究型展览、公共文化项目、预算与多方协作，并在项目全过程落实无障碍和清晰文档。",
  );
  await page.getByLabel("目标组织领域").selectOption(["disc-2", "disc-4"]);
  await page.getByLabel("目标职位职能").selectOption(["func-2", "func-11"]);
  await page.getByRole("checkbox", { name: "混合" }).check();
  await page.getByRole("button", { name: "保存档案" }).click();
  await expect(page.getByRole("status")).toContainText("档案已保存");

  await page.goto("/dashboard/seeker/resumes");
  await page.getByLabel("版本名称", { exact: true }).first().fill(`E2E 简历 ${marker}`);
  await page.getByLabel("PDF 文件", { exact: true }).setInputFiles({
    name: `e2e-${marker}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"),
  });
  await page.getByRole("button", { name: "私密上传" }).click();
  await expect(page.getByRole("status")).toContainText("简历已上传");
  await expect(page.getByText(`E2E 简历 ${marker}`, { exact: false }).first()).toBeVisible();

  await page.goto("/jobs?q=Demo&workMode=hybrid&sort=newest");
  await expect(page.locator('input[name="q"]').first()).toHaveValue("Demo");
  await page.getByRole("link", { name: "保存此搜索" }).click();
  await expect(page).toHaveURL(/\/dashboard\/seeker\/searches/);
  await page.getByLabel("提醒名称").fill(`E2E 提醒 ${marker}`);
  await page.getByLabel("频率", { exact: true }).selectOption("weekly");
  await page.getByRole("button", { name: "保存提醒" }).click();
  await expect(page.locator(".status-message[role='status']")).toContainText("职位提醒已创建");
  await expect(page.getByText(`E2E 提醒 ${marker}`)).toBeVisible();

  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});
