import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "招聘方定价",
  description: "艺途 Beta 期间免费发布，经组织验证和职位审核后公开。",
  alternates: { canonical: "/pricing" },
};

export default async function PricingPage() {
  const { locale } = await getDictionary();
  return (
    <main id="main-content" className="page-shell">
      <div className="container">
        <header className="page-header">
          <div>
            <p className="section-kicker">Beta pricing</p>
            <h1>{locale === "en" ? "Free to post during beta." : "Beta 期间，免费发布。"}</h1>
          </div>
          <p className="page-header-copy">
            {locale === "en"
              ? "Free does not mean unreviewed. Organization verification, complete pay information and human approval are still required."
              : "免费不等于免审核。组织仍需完成真实性验证，职位必须提供完整薪酬，并通过人工审核。"}
          </p>
        </header>
        <div className="pricing-grid">
          <article className="pricing-primary">
            <p className="section-kicker">Current / 当前</p>
            <h2>{locale === "en" ? "Beta job post" : "Beta 单条职位"}</h2>
            <p className="price">0 <span>CNY</span></p>
            <ul>
              <li>{locale === "en" ? "Organization verification" : "组织真实性验证"}</li>
              <li>{locale === "en" ? "Eligibility and compliance review" : "资格与合规审核"}</li>
              <li>{locale === "en" ? "Internal or external application method" : "内部或外部申请方式"}</li>
              <li>{locale === "en" ? "Recruiter pipeline and status notifications" : "招聘管线与状态通知"}</li>
            </ul>
            <Link className="button button-accent" href="/dashboard/recruiter">
              {locale === "en" ? "Start recruiting" : "开始招聘"}
            </Link>
          </article>
          <article className="pricing-future">
            <p className="section-kicker">Feature-gated / 功能开关</p>
            <h2>{locale === "en" ? "Future commercial options" : "后续商业化选项"}</h2>
            <p>
              {locale === "en"
                ? "Single paid posts, featured placement and organization credit plans are modelled separately from job approval. They remain disabled in beta."
                : "单条付费、精选展示和组织职位额度已作为独立订单模型预留，与职位审核状态分离；Beta 默认关闭。"}
            </p>
            <p>
              {locale === "en"
                ? "When enabled, checkout will use a hosted payment page and server-verified, idempotent webhooks. The platform will not store card details."
                : "启用后将使用托管结账页和服务端验签、幂等 webhook；平台不会保存银行卡信息。"}
            </p>
          </article>
        </div>
      </div>
    </main>
  );
}
