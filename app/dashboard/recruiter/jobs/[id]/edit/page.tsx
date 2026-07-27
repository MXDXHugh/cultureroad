import Link from "next/link";
import { notFound } from "next/navigation";
import {
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  PAY_PERIODS,
  WORK_MODES,
} from "@/domain/catalog";
import { ensureDatabase } from "@/db/bootstrap";
import { requireOrganizationRole, requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditJobPage({ params, searchParams }: Props) {
  const [{ id }, query, user, { locale }] = await Promise.all([
    params,
    searchParams,
    requireUser("/dashboard/recruiter/jobs", ["recruiter"]),
    getDictionary(),
  ]);
  const db = await ensureDatabase();
  const job = await db
    .prepare(
      `SELECT * FROM jobs WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
    )
    .bind(id)
    .first<Record<string, string | number | null> & { organization_id: string }>();
  if (!job) notFound();
  await requireOrganizationRole(user.id, job.organization_id, ["owner", "admin", "recruiter"]);
  if (!["draft", "changes_requested", "rejected"].includes(String(job.status))) notFound();
  const functions = await db
    .prepare(
      `SELECT id, name_zh AS nameZh, name_en AS nameEn
       FROM job_functions WHERE is_active = 1 ORDER BY sort_order`,
    )
    .all<{ id: string; nameZh: string; nameEn: string }>();
  const en = locale === "en";
  const label = (zh: string, enText: string) => (en ? enText : zh);
  const error = typeof query.error === "string" ? query.error : "";
  const value = (key: string) => String(job[key] ?? "");

  return (
    <>
      <header className="dashboard-header">
        <div>
          <Link className="back-link" href={`/dashboard/recruiter/jobs/${id}/preview`}>
            ← {label("返回职位预览", "Back to job preview")}
          </Link>
          <p className="section-kicker">Draft editor</p>
          <h1>{label("编辑职位草稿", "Edit job draft")}</h1>
        </div>
        <span className={`status-label status-${job.status}`}>{String(job.status)}</span>
      </header>
      {error && <div className="status-message status-message-error" role="alert">{error}</div>}
      <form className="job-wizard" action={`/api/jobs/${id}/edit`} method="post">
        <section className="form-section">
          <div className="form-section-heading"><span>01</span><div><h2>{label("职位与合同", "Role and contract")}</h2></div></div>
          <Field id="title" label={label("职位标题", "Job title")} value={value("title")} />
          <div className="form-row form-row-3">
            <Select id="functionId" label={label("职位职能", "Job function")} value={value("function_id")} options={functions.results.map((item) => [item.id, en ? item.nameEn : item.nameZh])} />
            <Select id="employmentType" label={label("工作类型", "Employment type")} value={value("employment_type")} options={EMPLOYMENT_TYPES.map(([key, zh, enText]) => [key, label(zh, enText)])} />
            <Select id="experienceLevel" label={label("经验级别", "Experience")} value={value("experience_level")} options={EXPERIENCE_LEVELS.map(([key, zh, enText]) => [key, label(zh, enText)])} />
          </div>
          <div className="form-row form-row-3">
            <Field id="country" label={label("国家 / 地区", "Country / region")} value={value("country")} />
            <Field id="city" label={label("城市", "City")} value={value("city")} required={false} />
            <Select id="workMode" label={label("工作方式", "Work mode")} value={value("work_mode")} options={WORK_MODES.map(([key, zh, enText]) => [key, label(zh, enText)])} />
          </div>
        </section>
        <section className="form-section">
          <div className="form-section-heading"><span>02</span><div><h2>{label("薪酬与截止", "Pay and deadline")}</h2></div></div>
          <div className="form-row form-row-3">
            <Field id="salaryMin" label={label("薪酬下限", "Minimum pay")} value={value("salary_min")} type="number" />
            <Field id="salaryMax" label={label("薪酬上限", "Maximum pay")} value={value("salary_max")} type="number" />
            <Field id="currency" label={label("币种", "Currency")} value={value("currency")} />
          </div>
          <div className="form-row">
            <Select id="payPeriod" label={label("计薪周期", "Pay period")} value={value("pay_period")} options={PAY_PERIODS.map(([key, zh, enText]) => [key, label(zh, enText)])} />
            <Field id="applicationDeadline" label={label("申请截止", "Application deadline")} value={toLocalDateTime(value("application_deadline"))} type="datetime-local" />
          </div>
        </section>
        <section className="form-section">
          <div className="form-section-heading"><span>03</span><div><h2>{label("职责与要求", "Role content")}</h2></div></div>
          <TextArea id="summary" label={label("职位概述", "Summary")} value={value("summary")} minLength={40} />
          <TextArea id="responsibilities" label={label("工作职责", "Responsibilities")} value={value("responsibilities")} minLength={40} />
          <TextArea id="requirements" label={label("必备条件", "Essential criteria")} value={value("requirements")} minLength={20} />
          <TextArea id="preferredQualifications" label={label("加分条件", "Desirable criteria")} value={value("preferred_qualifications")} />
          <TextArea id="benefits" label={label("福利", "Benefits")} value={value("benefits")} />
          <TextArea id="hiringProcess" label={label("招聘流程", "Hiring process")} value={value("hiring_process")} />
          <TextArea id="accessibilitySupport" label={label("无障碍安排", "Recruitment adjustments")} value={value("accessibility_support")} />
          <TextArea id="ediStatement" label={label("平等、多元与包容声明", "EDI statement")} value={value("edi_statement")} />
        </section>
        <div className="form-submit-row">
          <button className="button button-accent" type="submit">{label("保存并返回预览", "Save and return to preview")}</button>
        </div>
      </form>
    </>
  );
}

function Field({ id, label, value, type = "text", required = true }: { id: string; label: string; value: string; type?: string; required?: boolean }) {
  return <div className="form-field"><label htmlFor={id}>{label}</label><input id={id} name={id} type={type} defaultValue={value} required={required} min={type === "number" ? "0.01" : undefined} step={type === "number" ? "0.01" : undefined} /></div>;
}

function Select({ id, label, value, options }: { id: string; label: string; value: string; options: ReadonlyArray<readonly [string, string]> }) {
  return <div className="form-field"><label htmlFor={id}>{label}</label><select id={id} name={id} defaultValue={value} required>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></div>;
}

function TextArea({ id, label, value, minLength }: { id: string; label: string; value: string; minLength?: number }) {
  return <div className="form-field"><label htmlFor={id}>{label}</label><textarea id={id} name={id} defaultValue={value} minLength={minLength} required={minLength !== undefined} /></div>;
}

function toLocalDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
