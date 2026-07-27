import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { requireOrganizationRole, requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function VerifyOrganizationPage({ searchParams }: Props) {
  const params = await searchParams;
  const organizationId = typeof params.organization === "string" ? params.organization : "";
  const [user, { locale }] = await Promise.all([
    requireUser(`/dashboard/recruiter/organization/verify?organization=${organizationId}`, ["recruiter"]),
    getDictionary(),
  ]);
  await requireOrganizationRole(user.id, organizationId, ["owner", "admin"]);
  const db = await ensureDatabase();
  const organization = await db
    .prepare(
      `SELECT id, name, website_url AS websiteUrl, email_domain AS emailDomain,
       verification_status AS verificationStatus FROM organizations WHERE id = ? LIMIT 1`,
    )
    .bind(organizationId)
    .first<{ id: string; name: string; websiteUrl: string; emailDomain: string; verificationStatus: string }>();
  const en = locale === "en";
  const error = typeof params.error === "string" ? params.error : "";
  const submitted = params.submitted === "1";
  if (!organization) return <div className="empty-state"><h1>{en ? "Organization not found" : "组织不存在"}</h1></div>;

  return (
    <>
      <header className="dashboard-header">
        <div>
          <Link className="back-link" href="/dashboard/recruiter/organization">
            ← {en ? "Back to organization" : "返回组织管理"}
          </Link>
          <p className="section-kicker">Verification request</p>
          <h1>{organization.name}</h1>
        </div>
        <span className={`status-label status-${organization.verificationStatus}`}>{organization.verificationStatus}</span>
      </header>
      {submitted && <div className="status-message">{en ? "Verification submitted for human review." : "验证申请已提交人工审核。"}</div>}
      {error && <div className="status-message status-message-error">{error}</div>}
      <div className="verification-summary">
        <p><strong>{en ? "Website:" : "网站："}</strong> {organization.websiteUrl}</p>
        <p><strong>{en ? "Work email domain:" : "工作邮箱域名："}</strong> {organization.emailDomain}</p>
      </div>
      <form
        className="dashboard-form"
        action={`/api/organizations/${organization.id}/verification`}
        method="post"
        encType="multipart/form-data"
      >
        <input type="hidden" name="organizationId" value={organization.id} />
        <section className="form-section">
          <div className="form-section-heading">
            <span>01</span>
            <div>
              <h2>{en ? "Registration and identity information" : "登记与身份信息"}</h2>
              <p>{en ? "Describe the legal or operating identity and how it can be verified." : "说明组织的法律或运营身份，以及管理员可以如何核验。"}</p>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="registrationInfo">{en ? "Verification context" : "核验说明"}</label>
            <textarea id="registrationInfo" name="registrationInfo" minLength={20} required />
          </div>
          <div className="form-field">
            <label htmlFor="document">{en ? "Optional evidence (PDF, max 5 MB)" : "可选证明材料（PDF，最大 5 MB）"}</label>
            <input id="document" name="document" type="file" accept="application/pdf,.pdf" />
            <small>{en ? "Private: visible only to authorized members and administrators." : "私有文件：仅获授权组织成员与管理员可访问。"}</small>
          </div>
        </section>
        <label className="checkbox-row terms-check">
          <input type="checkbox" name="declaration" required />
          <span>{en ? "I confirm this information is accurate and I am authorized to act for the organization." : "我确认信息真实，并已获得代表该组织提交的授权。"}</span>
        </label>
        <button className="button button-accent" type="submit">{en ? "Submit for review" : "提交审核"}</button>
      </form>
    </>
  );
}
