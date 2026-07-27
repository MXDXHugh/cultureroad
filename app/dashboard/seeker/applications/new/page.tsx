import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { ensureDatabase } from "@/db/bootstrap";
import { getJobById } from "@/db/repository";
import { requireUser } from "@/lib/auth";
import { formatDate, formatSalary } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewApplicationPage({ searchParams }: Props) {
  const params = await searchParams;
  const jobId = typeof params.job === "string" ? params.job : "";
  const [user, { locale, dictionary }, job] = await Promise.all([
    requireUser(`/dashboard/seeker/applications/new?job=${encodeURIComponent(jobId)}`, ["seeker"]),
    getDictionary(),
    getJobById(jobId),
  ]);
  const en = locale === "en";
  if (!job || job.applicationMethod !== "internal") {
    return (
      <div className="empty-state">
        <h1>{en ? "This internal application is unavailable." : "此内部申请不可用。"}</h1>
        <Link className="button button-dark" href="/jobs">{en ? "Back to jobs" : "返回职位"}</Link>
      </div>
    );
  }
  const db = await ensureDatabase();
  const resumes = await db
    .prepare(
      `SELECT id, name, original_name AS originalName, is_default AS isDefault
       FROM resumes WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY is_default DESC, datetime(created_at) DESC`,
    )
    .bind(user.id)
    .all<{ id: string; name: string; originalName: string; isDefault: number }>();
  const existing = await db
    .prepare(
      `SELECT id, resume_id AS resumeId, cover_letter AS coverLetter, status
       FROM applications WHERE seeker_user_id = ? AND job_id = ? LIMIT 1`,
    )
    .bind(user.id, job.id)
    .first<{ id: string; resumeId: string | null; coverLetter: string | null; status: string }>();
  const questions = await db
    .prepare(
      `SELECT q.id, q.prompt, q.response_type AS responseType, q.is_required AS isRequired,
       a.answer FROM screening_questions q
       LEFT JOIN application_answers a ON a.question_id = q.id
       AND a.application_id = ?
       WHERE q.job_id = ? AND q.is_compliant = 1
       ORDER BY q.sort_order`,
    )
    .bind(existing?.id ?? "", job.id)
    .all<{ id: string; prompt: string; responseType: string; isRequired: number; answer: string | null }>();
  const error = typeof params.error === "string" ? params.error : "";
  const errorField = typeof params.field === "string" ? params.field : "";

  if (existing?.status === "submitted") {
    return (
      <div className="empty-state">
        <h1>{en ? "You already applied to this job." : "你已提交过该职位的申请。"}</h1>
        <Link className="button button-dark" href={`/dashboard/seeker/applications/${existing.id}`}>
          {en ? "View application" : "查看申请"}
        </Link>
      </div>
    );
  }

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Internal application</p>
          <h1>{en ? "Prepare your application" : "准备申请"}</h1>
        </div>
        <Link href={`/jobs/${job.slug}`}>{en ? "View job ↗" : "查看职位 ↗"}</Link>
      </header>
      <section className="application-job-summary">
        <div>
          <p className="section-kicker">{dictionary.jobs.overview}</p>
          <h2>{job.title}</h2>
          <p>{job.organizationName}</p>
        </div>
        <dl>
          <div>
            <dt>{dictionary.jobs.salary}</dt>
            <dd>{formatSalary(job.salaryMin, job.salaryMax, job.currency, job.payPeriod, locale)}</dd>
          </div>
          <div>
            <dt>{dictionary.jobs.deadline}</dt>
            <dd>{formatDate(job.applicationDeadline, locale)}</dd>
          </div>
        </dl>
      </section>
      {error && <div className="status-message status-message-error" role="alert">{error}</div>}
      {!resumes.results.length ? (
        <div className="empty-state">
          <h2>{en ? "Add a resume first" : "请先添加简历"}</h2>
          <p>{en ? "Your resume remains private until you submit." : "提交申请前，简历不会向招聘方开放。"}</p>
          <Link className="button button-dark" href="/dashboard/seeker/resumes">{en ? "Upload resume" : "上传简历"}</Link>
        </div>
      ) : (
        <form className="dashboard-form" action="/api/applications/draft" method="post">
          <input type="hidden" name="jobId" value={job.id} />
          <section className="form-section">
            <div className="form-section-heading">
              <span>01</span>
              <div>
                <h2>{en ? "Choose a resume" : "选择简历"}</h2>
                <p>{en ? "Only this submitted version is shared." : "只会授权访问本次提交所选版本。"}</p>
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="resumeId">{en ? "Resume version" : "简历版本"}</label>
              <select
                id="resumeId"
                name="resumeId"
                defaultValue={existing?.resumeId ?? resumes.results[0]?.id}
                required
                aria-invalid={errorField === "resumeId"}
                aria-describedby={errorField === "resumeId" ? "resumeId-error" : undefined}
              >
                {resumes.results.map((resume) => (
                  <option value={resume.id} key={resume.id}>
                    {resume.name} {resume.isDefault ? (en ? "(default)" : "（默认）") : ""}
                  </option>
                ))}
              </select>
              {error && errorField === "resumeId" && <small className="field-error" id="resumeId-error">{error}</small>}
            </div>
          </section>
          {questions.results.length > 0 && (
            <section className="form-section">
              <div className="form-section-heading">
                <span>02</span>
                <div>
                  <h2>{en ? "Role-specific questions" : "职位筛选问题"}</h2>
                  <p>{en ? "These questions passed the platform's sensitive-information checks." : "这些问题已通过平台敏感信息检查。"}</p>
                </div>
              </div>
              {questions.results.map((question) => (
                <div className="form-field" key={question.id}>
                  <label htmlFor={`question-${question.id}`}>{question.prompt}</label>
                  {question.responseType === "yes_no" ? (
                    <select
                      id={`question-${question.id}`}
                      name={`question:${question.id}`}
                      defaultValue={question.answer ?? ""}
                      required={Boolean(question.isRequired)}
                    >
                      <option value="">{en ? "Select" : "请选择"}</option>
                      <option value="yes">{en ? "Yes" : "是"}</option>
                      <option value="no">{en ? "No" : "否"}</option>
                    </select>
                  ) : question.responseType === "short_text" ? (
                    <input
                      id={`question-${question.id}`}
                      name={`question:${question.id}`}
                      defaultValue={question.answer ?? ""}
                      required={Boolean(question.isRequired)}
                    />
                  ) : (
                    <textarea
                      id={`question-${question.id}`}
                      name={`question:${question.id}`}
                      defaultValue={question.answer ?? ""}
                      required={Boolean(question.isRequired)}
                    />
                  )}
                </div>
              ))}
            </section>
          )}
          <section className="form-section">
            <div className="form-section-heading">
              <span>03</span>
              <div>
                <h2>{en ? "Short cover letter" : "简短求职信"}</h2>
                <p>{en ? "Focus on relevant experience and motivation. Do not include unrelated sensitive information." : "请聚焦相关经验与动机，不要填写与工作无关的敏感信息。"}</p>
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="coverLetter">{en ? "Cover letter" : "求职信"}</label>
              <textarea
                id="coverLetter"
                name="coverLetter"
                defaultValue={existing?.coverLetter ?? ""}
                minLength={40}
                required
                aria-invalid={errorField === "coverLetter"}
                aria-describedby={errorField === "coverLetter" ? "coverLetter-error" : undefined}
              />
              {error && errorField === "coverLetter" && <small className="field-error" id="coverLetter-error">{error}</small>}
            </div>
          </section>
          <div className="form-submit-row">
            <SubmitButton className="button button-accent" pendingLabel={en ? "Saving draft…" : "正在保存草稿…"}>
              {en ? "Save draft and preview" : "保存草稿并预览"}
            </SubmitButton>
            <span>{en ? "Nothing is submitted yet." : "此步骤不会立即提交申请。"}</span>
          </div>
        </form>
      )}
    </>
  );
}
