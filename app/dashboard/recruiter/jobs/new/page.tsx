import Link from "next/link";
import { JobForm } from "@/components/JobForm";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewJobPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/recruiter/jobs/new", ["recruiter"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const organizations = await db
    .prepare(
      `SELECT o.id, o.name, o.verification_status AS verificationStatus,
       d.name_zh AS disciplineZh, d.name_en AS disciplineEn
       FROM organization_members m JOIN organizations o ON o.id = m.organization_id
       LEFT JOIN disciplines d ON d.id = o.discipline_id
       WHERE m.user_id = ? AND m.accepted_at IS NOT NULL
       AND m.role IN ('owner','admin','recruiter') AND o.deleted_at IS NULL
       ORDER BY o.name`,
    )
    .bind(user.id)
    .all<{
      id: string;
      name: string;
      verificationStatus: string;
      disciplineZh: string | null;
      disciplineEn: string | null;
    }>();
  const functions = await db
    .prepare(
      `SELECT id, slug, name_zh AS nameZh, name_en AS nameEn
       FROM job_functions WHERE is_active = 1 ORDER BY sort_order`,
    )
    .all<{ id: string; slug: string; nameZh: string; nameEn: string }>();
  const en = locale === "en";
  const error = typeof params.error === "string" ? params.error : "";
  if (!organizations.results.length) {
    return (
      <div className="empty-state">
        <h1>{en ? "Create an organization before drafting a job." : "创建组织后才能建立职位草稿。"}</h1>
        <Link className="button button-dark" href="/dashboard/recruiter/organization">{en ? "Create organization" : "创建组织"}</Link>
      </div>
    );
  }

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Job publishing wizard</p>
          <h1>{en ? "Create a transparent job" : "创建薪酬透明的职位"}</h1>
        </div>
        <Link href="/policies/eligibility">{en ? "Review eligibility policy ↗" : "查看发布资格政策 ↗"}</Link>
      </header>
      <JobForm
        locale={locale}
        organizations={organizations.results.map((organization) => ({
          id: organization.id,
          name: organization.name,
          verificationStatus: organization.verificationStatus,
          disciplineName: locale === "en" ? organization.disciplineEn : organization.disciplineZh,
        }))}
        error={error}
        functions={functions.results}
      />
    </>
  );
}
