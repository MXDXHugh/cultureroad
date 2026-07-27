import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "关于艺途",
  description: "了解艺途为什么专注艺术文化行业、公平招聘与薪酬透明。",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const { locale } = await getDictionary();
  return (
    <main id="main-content" className="page-shell prose-page">
      <div className="container editorial-page">
        <header className="editorial-hero">
          <p className="section-kicker">About / 关于</p>
          <h1>
            {locale === "en"
              ? "Cultural work deserves infrastructure built for its reality."
              : "文化工作，值得一套理解其真实处境的基础设施。"}
          </h1>
          <p>
            {locale === "en"
              ? "CulturePath is a focused careers platform for arts, culture, creative practice and heritage. It is designed around sector eligibility, pay transparency, human review, accessible hiring and privacy-respecting applications."
              : "艺途是一套面向艺术、文化、创意与遗产行业的垂直职业平台。产品从行业准入、薪酬透明、人工审核、无障碍招聘和申请隐私出发，而不是给通用招聘网站换一套标签。"}
          </p>
        </header>
        <section className="principles-grid">
          {[
            ["01", "清楚定义行业边界", "组织领域与职位职能分开表达，让博物馆会计与科技公司视觉设计师都能被准确归类。", "Define the sector clearly", "Organization field and job function are separate, so a museum accountant and a tech-company visual designer both fit for the right reasons."],
            ["02", "让劳动条件可比较", "正式职位必须展示薪酬下限、上限、币种和周期，不能用“面议”掩盖关键条件。", "Make conditions comparable", "Paid roles disclose minimum, maximum, currency and period. 'Negotiable' cannot hide material terms."],
            ["03", "由人作出审核决定", "自动检查只提示风险；批准、拒绝和申诉复核由有责任边界的管理员完成。", "Keep humans accountable", "Automation raises risk signals. Administrators remain responsible for approvals, rejections and appeals."],
            ["04", "默认保护个人资料", "简历、申请与组织验证材料不使用永久公开地址，访问由服务端权限决定。", "Protect people by default", "Resumes, applications and verification evidence are private; server-side authorization controls access."],
          ].map(([number, zhTitle, zhBody, enTitle, enBody]) => (
            <article key={number}>
              <span>{number}</span>
              <h2>{locale === "en" ? enTitle : zhTitle}</h2>
              <p>{locale === "en" ? enBody : zhBody}</p>
            </article>
          ))}
        </section>
        <div className="editorial-callout">
          <h2>{locale === "en" ? "This is a beta foundation" : "这是一个 Beta 基础版本"}</h2>
          <p>
            {locale === "en"
              ? "Sample organizations and jobs are fictional and labelled Demo. No partnership or endorsement is implied. Before a public launch, policy drafts require jurisdiction-specific legal review and live service providers must be configured."
              : "站内示例机构与职位均为虚构 Demo，不代表任何真实合作或背书。公开上线前，政策草案需要按首发司法辖区完成法律审查，并配置正式的邮件、存储与支付服务。"}
          </p>
          <Link className="button button-dark" href="/jobs">
            {locale === "en" ? "Explore jobs" : "浏览职位"}
          </Link>
        </div>
      </div>
    </main>
  );
}
