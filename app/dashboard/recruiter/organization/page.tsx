import Link from "next/link";
import { ORGANIZATION_DISCIPLINES } from "@/domain/catalog";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RecruiterOrganizationPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/recruiter/organization", ["recruiter"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const organizations = await db
    .prepare(
      `SELECT o.id, o.slug, o.name, o.verification_status AS verificationStatus,
       o.summary, o.website_url AS websiteUrl, m.role
       FROM organization_members m JOIN organizations o ON o.id = m.organization_id
       WHERE m.user_id = ? AND m.accepted_at IS NOT NULL AND o.deleted_at IS NULL
       ORDER BY o.name`,
    )
    .bind(user.id)
    .all<{
      id: string;
      slug: string;
      name: string;
      verificationStatus: string;
      summary: string | null;
      websiteUrl: string | null;
      role: string;
    }>();
  const en = locale === "en";
  const error = typeof params.error === "string" ? params.error : "";
  const created = params.created === "1";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Organization identity</p>
          <h1>{en ? "Organizations and verification" : "组织与验证"}</h1>
        </div>
      </header>
      {created && <div className="status-message">{en ? "Organization created." : "组织已创建。"}</div>}
      {error && <div className="status-message status-message-error">{error}</div>}
      {organizations.results.length > 0 && (
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading"><h2>{en ? "Organizations you belong to" : "你所属的组织"}</h2></div>
          <ul className="data-list">
            {organizations.results.map((organization) => (
              <li key={organization.id}>
                <div>
                  <h3>{organization.name}</h3>
                  <p>{organization.websiteUrl} · {organization.role}</p>
                </div>
                <div className="data-actions">
                  <span className={`status-label status-${organization.verificationStatus}`}>{organization.verificationStatus}</span>
                  {["not_submitted", "needs_information"].includes(organization.verificationStatus) && ["owner", "admin"].includes(organization.role) && (
                    <Link className="arrow-link" href={`/dashboard/recruiter/organization/verify?organization=${organization.id}`}>
                      {en ? "Submit verification" : "提交验证"} →
                    </Link>
                  )}
                  {organization.verificationStatus === "verified" && (
                    <Link href={`/organizations/${organization.slug}`}>{en ? "Public profile ↗" : "公开主页 ↗"}</Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Create an organization" : "创建组织"}</h2></div>
        <form className="dashboard-form organization-form" action="/api/organizations" method="post">
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="name">{en ? "Organization name" : "组织名称"}</label>
              <input id="name" name="name" required />
            </div>
            <div className="form-field">
              <label htmlFor="nameEn">{en ? "English / alternate name" : "英文 / 其他名称"}</label>
              <input id="nameEn" name="nameEn" />
            </div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="disciplineId">{en ? "Organization field" : "组织所属领域"}</label>
              <select id="disciplineId" name="disciplineId" required>
                {ORGANIZATION_DISCIPLINES.map((item) => (
                  <option value={item.id} key={item.id}>{locale === "en" ? item.en : item.zh}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="organizationType">{en ? "Organization type" : "组织类型"}</label>
              <input id="organizationType" name="organizationType" placeholder={en ? "e.g. Nonprofit gallery" : "例如：非营利画廊"} required />
            </div>
          </div>
          <div className="form-row form-row-3">
            <div className="form-field">
              <label htmlFor="sizeBand">{en ? "Size" : "规模"}</label>
              <select id="sizeBand" name="sizeBand">
                {["1–10", "11–50", "51–200", "201–500", "501+"].map((size) => <option key={size}>{size}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="country">{en ? "Country / region" : "国家 / 地区"}</label>
              <input id="country" name="country" required />
            </div>
            <div className="form-field">
              <label htmlFor="city">{en ? "City" : "城市"}</label>
              <input id="city" name="city" required />
            </div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="websiteUrl">{en ? "Official website" : "官方网站"}</label>
              <input id="websiteUrl" name="websiteUrl" type="url" required />
            </div>
            <div className="form-field">
              <label htmlFor="emailDomain">{en ? "Work email domain" : "工作邮箱域名"}</label>
              <input id="emailDomain" name="emailDomain" placeholder="example.org" required />
            </div>
          </div>
          <fieldset className="inline-choice">
            <legend>{en ? "Is this organization itself part of the cultural sector?" : "该组织本身是否属于艺术文化相关行业？"}</legend>
            <label><input type="radio" name="isCulturalSector" value="1" defaultChecked /> {en ? "Yes — Rule A may apply" : "是 — 可能适用规则 A"}</label>
            <label><input type="radio" name="isCulturalSector" value="0" /> {en ? "No — only cultural job functions may be posted" : "否 — 只能发布文化创意职能职位"}</label>
          </fieldset>
          <div className="form-field">
            <label htmlFor="summary">{en ? "About the organization" : "组织简介"}</label>
            <textarea id="summary" name="summary" minLength={40} required />
          </div>
          <div className="form-field">
            <label htmlFor="mission">{en ? "Mission" : "使命"}</label>
            <textarea id="mission" name="mission" minLength={20} required />
          </div>
          <div className="form-field">
            <label htmlFor="accessibilityStatement">{en ? "Accessibility statement" : "无障碍说明"}</label>
            <textarea id="accessibilityStatement" name="accessibilityStatement" minLength={10} required />
          </div>
          <button className="button button-accent" type="submit">{en ? "Create organization" : "创建组织"}</button>
        </form>
      </section>
    </>
  );
}
