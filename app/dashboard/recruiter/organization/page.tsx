import Link from "next/link";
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
  const [availableOrganizations, joinRequests, disciplines] = await Promise.all([
    db
      .prepare(
        `SELECT o.id, o.name, o.city, o.country FROM organizations o
         WHERE o.deleted_at IS NULL AND o.verification_status = 'verified'
           AND NOT EXISTS (
             SELECT 1 FROM organization_members m
             WHERE m.organization_id = o.id AND m.user_id = ?
           )
         ORDER BY o.name LIMIT 100`,
      )
      .bind(user.id)
      .all<{ id: string; name: string; city: string | null; country: string | null }>(),
    db
      .prepare(
        `SELECT r.id, r.status, r.requested_role AS requestedRole,
         r.review_reason AS reviewReason, r.created_at AS createdAt, o.name
         FROM organization_join_requests r JOIN organizations o ON o.id = r.organization_id
         WHERE r.requester_user_id = ? ORDER BY datetime(r.created_at) DESC LIMIT 20`,
      )
      .bind(user.id)
      .all<{
        id: string;
        status: string;
        requestedRole: string;
        reviewReason: string | null;
        createdAt: string;
        name: string;
      }>(),
    db
      .prepare(
        `SELECT id, name_zh AS nameZh, name_en AS nameEn
         FROM disciplines WHERE is_active = 1 ORDER BY sort_order`,
      )
      .all<{ id: string; nameZh: string; nameEn: string }>(),
  ]);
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
      {params.appealed === "1" && <div className="status-message" role="status">{en ? "Appeal submitted for human review." : "申诉已提交人工复核。"}</div>}
      {params.join === "requested" && <div className="status-message" role="status">{en ? "Join request submitted." : "加入组织申请已提交。"}</div>}
      {params.join === "withdrawn" && <div className="status-message" role="status">{en ? "Join request withdrawn." : "加入组织申请已撤回。"}</div>}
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
                  {["owner", "admin"].includes(organization.role) && (
                    <Link href={`/dashboard/recruiter/organization/${organization.id}/edit`}>
                      {en ? "Edit organization" : "编辑组织"}
                    </Link>
                  )}
                  {["rejected", "suspended"].includes(organization.verificationStatus) &&
                    ["owner", "admin"].includes(organization.role) && (
                      <details className="inline-details">
                        <summary>{en ? "Request an appeal" : "申请人工复核"}</summary>
                        <form action="/api/moderation/appeal" method="post">
                          <input type="hidden" name="targetType" value="organization" />
                          <input type="hidden" name="targetId" value={organization.id} />
                          <div className="form-field">
                            <label htmlFor={`org-appeal-${organization.id}`}>{en ? "New evidence or reason" : "申诉理由或补充材料说明"}</label>
                            <textarea id={`org-appeal-${organization.id}`} name="reason" minLength={20} required />
                          </div>
                          <button className="button button-outline" type="submit">{en ? "Submit appeal" : "提交申诉"}</button>
                        </form>
                      </details>
                    )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Request access to an existing organization" : "申请加入已有组织"}</h2></div>
        {availableOrganizations.results.length ? (
          <form className="dashboard-form compact-form" action="/api/organizations/join-requests" method="post">
            <input type="hidden" name="operation" value="create" />
            <div className="form-row">
              <div className="form-field">
                <label htmlFor="joinOrganizationId">{en ? "Verified organization" : "已验证组织"}</label>
                <select id="joinOrganizationId" name="organizationId" required>
                  {availableOrganizations.results.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.name} · {[organization.city, organization.country].filter(Boolean).join(", ")}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="requestedRole">{en ? "Requested role" : "申请角色"}</label>
                <select id="requestedRole" name="requestedRole">
                  <option value="recruiter">Recruiter</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="joinMessage">{en ? "Why you should have access" : "加入说明"}</label>
              <textarea id="joinMessage" name="message" minLength={10} required />
            </div>
            <button className="button button-dark" type="submit">{en ? "Submit request" : "提交申请"}</button>
          </form>
        ) : <p className="panel-copy">{en ? "No additional verified organizations are available." : "暂无可申请加入的其他已验证组织。"}</p>}
        {joinRequests.results.length > 0 && (
          <ul className="data-list">
            {joinRequests.results.map((joinRequest) => (
              <li key={joinRequest.id}>
                <div><h3>{joinRequest.name}</h3><p>{joinRequest.requestedRole} · {joinRequest.status}{joinRequest.reviewReason ? ` · ${joinRequest.reviewReason}` : ""}</p></div>
                {joinRequest.status === "pending" && (
                  <form action="/api/organizations/join-requests" method="post">
                    <input type="hidden" name="operation" value="withdraw" />
                    <input type="hidden" name="requestId" value={joinRequest.id} />
                    <button className="text-button" type="submit">{en ? "Withdraw" : "撤回"}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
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
                {disciplines.results.map((item) => (
                  <option value={item.id} key={item.id}>{locale === "en" ? item.nameEn : item.nameZh}</option>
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
