import type { Metadata } from "next";
import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "职业发展机会",
  description: "志愿、驻留、艺术家征集、开放申请、培训与行业活动的独立模块。",
  alternates: { canonical: "/opportunities" },
};

const opportunityTypes = [
  ["志愿参与", "Volunteer opportunities"],
  ["艺术家征集", "Artist calls"],
  ["驻留项目", "Residencies"],
  ["展览与开放申请", "Exhibition and open calls"],
  ["培训与专业发展", "Training and professional development"],
  ["行业活动", "Sector events"],
] as const;

export default async function OpportunitiesPage() {
  const [{ locale }, db] = await Promise.all([getDictionary(), ensureDatabase()]);
  const flag = await db
    .prepare("SELECT is_enabled AS isEnabled FROM feature_flags WHERE key = 'career_opportunities' LIMIT 1")
    .first<{ isEnabled: number }>();
  const en = locale === "en";
  const enabled = Boolean(flag?.isEnabled);

  return (
    <main id="main-content" className="page-shell opportunities-page">
      <div className="container">
        <header className="page-header opportunities-header">
          <div>
            <p className="section-kicker">Career development / 职业发展</p>
            <h1>{en ? "Opportunities beyond paid employment" : "带薪职位之外的职业发展机会"}</h1>
          </div>
          <p className="page-header-copy">
            {en
              ? "Volunteer roles, residencies, artist calls, training and events belong here—not in the paid jobs market."
              : "志愿、驻留、艺术家征集、培训和活动属于本独立模块，不会伪装成带薪职位。"}
          </p>
        </header>

        <section className="opportunity-boundary" aria-labelledby="opportunity-boundary-title">
          <div>
            <p className="section-kicker">{enabled ? "Module status: enabled" : "Module status: planned"}</p>
            <h2 id="opportunity-boundary-title">
              {enabled
                ? en
                  ? "The module is enabled for managed publication."
                  : "模块已启用，仅接受独立审核发布。"
                : en
                  ? "The data model is ready; public submissions are not open yet."
                  : "数据结构已预留，公开投稿尚未开放。"}
            </h2>
          </div>
          <p>
            {en
              ? "Paid employment always requires a complete salary range. Development opportunities use their own eligibility, funding and fee disclosures."
              : "正式就业必须提供完整薪酬区间；职业发展机会将使用独立的资格、资助与费用披露规则。"}
          </p>
        </section>

        <section className="opportunity-types" aria-labelledby="opportunity-types-title">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Independent taxonomy / 独立分类</p>
              <h2 id="opportunity-types-title">{en ? "What will live in this module" : "本模块包含什么"}</h2>
            </div>
          </div>
          <ol>
            {opportunityTypes.map(([zh, english], index) => (
              <li key={english}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{en ? english : zh}</strong>
              </li>
            ))}
          </ol>
        </section>

        <section className="opportunity-actions">
          <div>
            <h2>{en ? "Looking for paid work?" : "正在寻找带薪工作？"}</h2>
            <p>
              {en
                ? "The public job market contains reviewed, salary-transparent employment only."
                : "公共职位市场只展示经过审核、薪酬透明的正式就业职位。"}
            </p>
          </div>
          <div className="empty-actions">
            <Link className="button button-dark" href="/jobs">
              {en ? "Browse paid jobs" : "浏览带薪职位"}
            </Link>
            <Link className="button button-outline" href="/policies/eligibility">
              {en ? "Read the eligibility policy" : "查看发布资格政策"}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
