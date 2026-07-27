import Link from "next/link";
import { notFound } from "next/navigation";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser, requireOrganizationRole } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditOrganizationPage({ params, searchParams }: Props) {
  const [{ id }, query, user, { locale }] = await Promise.all([
    params,
    searchParams,
    requireUser("/dashboard/recruiter/organization", ["recruiter"]),
    getDictionary(),
  ]);
  await requireOrganizationRole(user.id, id, ["owner", "admin"]);
  const db = await ensureDatabase();
  const [organization, disciplines] = await Promise.all([
    db
      .prepare(
        `SELECT id, name, name_en AS nameEn, discipline_id AS disciplineId,
         organization_type AS organizationType, size_band AS sizeBand,
         country, city, website_url AS websiteUrl, email_domain AS emailDomain,
         summary, mission, accessibility_statement AS accessibilityStatement,
         is_cultural_sector AS isCulturalSector,
         verification_status AS verificationStatus
         FROM organizations WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      )
      .bind(id)
      .first<Record<string, string | number>>(),
    db
      .prepare(
        `SELECT id, name_zh AS nameZh, name_en AS nameEn
         FROM disciplines WHERE is_active = 1 ORDER BY sort_order`,
      )
      .all<{ id: string; nameZh: string; nameEn: string }>(),
  ]);
  if (!organization) notFound();
  const en = locale === "en";
  const error = typeof query.error === "string" ? query.error : "";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <Link className="back-link" href="/dashboard/recruiter/organization">
            ← {en ? "Back to organizations" : "返回组织与验证"}
          </Link>
          <p className="section-kicker">Organization profile</p>
          <h1>{en ? "Edit organization" : "编辑组织信息"}</h1>
        </div>
        <span className={`status-label status-${organization.verificationStatus}`}>
          {String(organization.verificationStatus)}
        </span>
      </header>
      {query.updated === "1" && <div className="status-message" role="status">{en ? "Organization updated." : "组织信息已更新。"}</div>}
      {error && <div className="status-message status-message-error" role="alert">{error}</div>}
      <div className="draft-notice">
        <strong>{en ? "Verification impact" : "验证状态影响"}</strong>
        <p>{en ? "Changes to identity, field, website, email domain or sector classification require renewed review." : "修改名称、领域、官网、邮箱域名或行业属性后，已验证组织需要重新提交材料审核。"}</p>
      </div>
      <form className="dashboard-form organization-form" action={`/api/organizations/${id}`} method="post">
        <div className="form-row">
          <Field id="name" label={en ? "Organization name" : "组织名称"} value={organization.name} />
          <Field id="nameEn" label={en ? "English / alternate name" : "英文 / 其他名称"} value={organization.nameEn} />
        </div>
        <div className="form-row">
          <div className="form-field">
            <label htmlFor="disciplineId">{en ? "Organization field" : "组织所属领域"}</label>
            <select id="disciplineId" name="disciplineId" defaultValue={String(organization.disciplineId)} required>
              {disciplines.results.map((item) => <option key={item.id} value={item.id}>{en ? item.nameEn : item.nameZh}</option>)}
            </select>
          </div>
          <Field id="organizationType" label={en ? "Organization type" : "组织类型"} value={organization.organizationType} />
        </div>
        <div className="form-row form-row-3">
          <div className="form-field">
            <label htmlFor="sizeBand">{en ? "Size" : "规模"}</label>
            <select id="sizeBand" name="sizeBand" defaultValue={String(organization.sizeBand)}>
              {["1–10", "11–50", "51–200", "201–500", "501+"].map((size) => <option key={size}>{size}</option>)}
            </select>
          </div>
          <Field id="country" label={en ? "Country / region" : "国家 / 地区"} value={organization.country} />
          <Field id="city" label={en ? "City" : "城市"} value={organization.city} />
        </div>
        <div className="form-row">
          <Field id="websiteUrl" label={en ? "Official website" : "官方网站"} value={organization.websiteUrl} type="url" />
          <Field id="emailDomain" label={en ? "Work email domain" : "工作邮箱域名"} value={organization.emailDomain} />
        </div>
        <fieldset className="inline-choice">
          <legend>{en ? "Cultural-sector organization?" : "该组织本身是否属于艺术文化相关行业？"}</legend>
          <label><input type="radio" name="isCulturalSector" value="1" defaultChecked={Boolean(organization.isCulturalSector)} /> {en ? "Yes" : "是"}</label>
          <label><input type="radio" name="isCulturalSector" value="0" defaultChecked={!organization.isCulturalSector} /> {en ? "No" : "否"}</label>
        </fieldset>
        <TextArea id="summary" label={en ? "About" : "组织简介"} value={organization.summary} minLength={40} />
        <TextArea id="mission" label={en ? "Mission" : "使命"} value={organization.mission} minLength={20} />
        <TextArea id="accessibilityStatement" label={en ? "Accessibility statement" : "无障碍说明"} value={organization.accessibilityStatement} minLength={10} />
        <button className="button button-accent" type="submit">{en ? "Save organization" : "保存组织信息"}</button>
      </form>
    </>
  );
}

function Field({ id, label, value, type = "text" }: { id: string; label: string; value: unknown; type?: string }) {
  return <div className="form-field"><label htmlFor={id}>{label}</label><input id={id} name={id} type={type} defaultValue={String(value ?? "")} required={id !== "nameEn"} /></div>;
}

function TextArea({ id, label, value, minLength }: { id: string; label: string; value: unknown; minLength: number }) {
  return <div className="form-field"><label htmlFor={id}>{label}</label><textarea id={id} name={id} defaultValue={String(value ?? "")} minLength={minLength} required /></div>;
}
