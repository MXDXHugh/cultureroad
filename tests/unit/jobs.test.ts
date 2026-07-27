import { describe, expect, it } from "vitest";
import {
  canTransitionJob,
  evaluateJobEligibility,
  isJobAccepting,
  jobDraftSchema,
  sanitizePlainText,
} from "../../domain/jobs";
import { isCulturalFunctionForNonCulturalOrganization } from "../../domain/catalog";

const baseJob = {
  organizationId: "org-demo",
  title: "博物馆数字体验设计师",
  functionId: "function-design",
  employmentType: "full_time" as const,
  experienceLevel: "mid" as const,
  vacancyCount: 1,
  country: "中国",
  city: "上海",
  address: "",
  isAddressPublic: false,
  workMode: "hybrid" as const,
  remoteRegions: "",
  weeklyHours: 40,
  salaryMin: 18_000,
  salaryMax: 25_000,
  currency: "cny",
  payPeriod: "month" as const,
  applicationDeadline: "2099-12-31T16:00",
  expectedStartDate: "",
  contractStartDate: "",
  contractEndDate: "",
  summary: "为公共文化空间设计清晰、包容并且可持续维护的数字参观体验。",
  responsibilities: "与策展、教育和工程团队协作，完成研究、原型、测试和交付，并维护设计系统。",
  requirements: "具备数字产品设计经验，能够组织用户研究，并能说明无障碍设计决策。",
  preferredQualifications: "",
  benefits: "",
  skills: ["用户研究", "无障碍设计"],
  applicationMethod: "internal" as const,
  externalApplicationUrl: "",
  applicationEmail: "",
  contactName: "",
  isContactPublic: false,
  hiringProcess: "",
  visaSupport: false,
  accessibilitySupport: "",
  ediStatement: "",
  screeningQuestions: "",
  saveAction: "submit" as const,
};

describe("职位准入与生命周期", () => {
  it("文化机构的非创意岗位符合规则 A", () => {
    const result = evaluateJobEligibility({
      ...baseJob,
      title: "财务主管",
      organizationIsCultural: true,
      functionIsCultural: false,
    });
    expect(result.rule).toBe("A");
    expect(result.eligibleForHumanReview).toBe(true);
  });

  it("非文化机构的文化职能符合规则 B", () => {
    const result = evaluateJobEligibility({
      ...baseJob,
      organizationIsCultural: false,
      functionIsCultural: true,
    });
    expect(result.rule).toBe("B");
    expect(result.eligibleForHumanReview).toBe(true);
  });

  it("两项都不符合时不能进入人工审核", () => {
    const result = evaluateJobEligibility({
      ...baseJob,
      title: "通用销售",
      organizationIsCultural: false,
      functionIsCultural: false,
    });
    expect(result.rule).toBe("none");
    expect(result.flags.some((flag) => flag.code === "industry_relevance")).toBe(true);
  });

  it("非文化组织只靠明确文化创意职能或文化项目语境进入规则 B", () => {
    expect(isCulturalFunctionForNonCulturalOrganization("func-7", "视觉设计师")).toBe(true);
    expect(isCulturalFunctionForNonCulturalOrganization("func-11", "通用商业活动经理")).toBe(false);
    expect(isCulturalFunctionForNonCulturalOrganization("func-11", "公共文化项目经理")).toBe(true);
    expect(isCulturalFunctionForNonCulturalOrganization("func-16", "文化公司财务")).toBe(false);
  });

  it("拒绝反向薪酬区间与过期截止日期", () => {
    const result = jobDraftSchema.safeParse({
      ...baseJob,
      salaryMin: 30_000,
      salaryMax: 20_000,
      applicationDeadline: "2020-01-01T00:00",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toEqual(
        expect.arrayContaining(["salaryMax", "applicationDeadline"]),
      );
    }
  });

  it("只有合法状态转换被允许", () => {
    expect(canTransitionJob("draft", "submitted")).toBe(true);
    expect(canTransitionJob("draft", "published")).toBe(false);
    expect(canTransitionJob("published", "expired")).toBe(true);
  });

  it("截止后停止接受申请", () => {
    const now = new Date("2026-07-27T12:00:00Z");
    expect(isJobAccepting("published", "2026-07-28T00:00:00Z", now)).toBe(true);
    expect(isJobAccepting("published", "2026-07-27T11:59:59Z", now)).toBe(false);
    expect(isJobAccepting("closed", "2026-07-28T00:00:00Z", now)).toBe(false);
  });

  it("移除脚本和任意 HTML", () => {
    expect(sanitizePlainText("<script>alert(1)</script><b>策展</b>\u0000")).toBe("策展");
  });
});
