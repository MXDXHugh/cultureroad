import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ApplicationDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const [user, { locale }, query] = await Promise.all([
    requireUser(`/dashboard/seeker/applications/${id}`, ["seeker"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const application = await db
    .prepare(
      `SELECT a.id, a.job_id AS jobId, a.resume_id AS resumeId, a.cover_letter AS coverLetter,
       a.status, a.stage, a.submitted_at AS submittedAt, a.updated_at AS updatedAt,
       j.title AS jobTitle, j.slug AS jobSlug, j.status AS jobStatus,
       j.application_deadline AS deadline,
       CASE WHEN j.status = 'published' AND datetime(j.application_deadline) > datetime('now')
         THEN 1 ELSE 0 END AS isAccepting,
       o.name AS organizationName,
       r.name AS resumeName, r.original_name AS resumeOriginalName
       FROM applications a JOIN jobs j ON j.id = a.job_id
       JOIN organizations o ON o.id = j.organization_id
       LEFT JOIN resumes r ON r.id = a.resume_id
       WHERE a.id = ? AND a.seeker_user_id = ? LIMIT 1`,
    )
    .bind(id, user.id)
    .first<{
      id: string;
      jobId: string;
      resumeId: string | null;
      coverLetter: string | null;
      status: string;
      stage: string;
      submittedAt: string | null;
      updatedAt: string;
      jobTitle: string;
      jobSlug: string;
      jobStatus: string;
      deadline: string;
      isAccepting: number;
      organizationName: string;
      resumeName: string | null;
      resumeOriginalName: string | null;
    }>();
  const en = locale === "en";
  if (!application) {
    return <div className="empty-state"><h1>{en ? "Application not found" : "申请不存在"}</h1></div>;
  }
  const [events, answers] = await Promise.all([
    db
      .prepare(
        `SELECT event_type AS eventType, from_value AS fromValue, to_value AS toValue,
         created_at AS createdAt FROM application_events
         WHERE application_id = ? AND visible_to_seeker = 1
         ORDER BY datetime(created_at) DESC`,
      )
      .bind(application.id)
      .all<{ eventType: string; fromValue: string | null; toValue: string | null; createdAt: string }>(),
    db
      .prepare(
        `SELECT q.prompt, a.answer FROM application_answers a
         JOIN screening_questions q ON q.id = a.question_id
         WHERE a.application_id = ? AND q.is_compliant = 1
         ORDER BY q.sort_order`,
      )
      .bind(application.id)
      .all<{ prompt: string; answer: string }>(),
  ]);
  const accepting = Boolean(application.isAccepting);
  const submitted = application.status === "submitted";
  const canWithdraw = submitted && !["offer", "hired", "withdrawn"].includes(application.stage);
  const saved = query.saved === "1";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <Link className="back-link" href="/dashboard/seeker/applications">
            ← {en ? "Back to applications" : "返回申请列表"}
          </Link>
          <p className="section-kicker">{submitted ? "Application timeline" : "Application preview"}</p>
          <h1>{application.jobTitle}</h1>
          <p>{application.organizationName}</p>
        </div>
        <Link href={`/jobs/${application.jobSlug}`}>{en ? "View job ↗" : "查看职位 ↗"}</Link>
      </header>
      {saved && <div className="status-message">{en ? "Draft saved. Review before submitting." : "草稿已保存，请预览后提交。"}</div>}
      <section className="application-preview">
        <div className="application-preview-main">
          <section>
            <p className="section-kicker">Resume / 简历</p>
            {application.resumeId ? (
              <>
                <h2>{application.resumeName}</h2>
                <p>{application.resumeOriginalName}</p>
                <a href={`/api/private-files/resumes/${application.resumeId}`}>{en ? "Secure preview ↗" : "安全预览 ↗"}</a>
              </>
            ) : (
              <p className="status-message status-message-error" role="alert">
                {en ? "This draft needs a resume before submission." : "该草稿需要重新选择简历后才能提交。"}
              </p>
            )}
          </section>
          <section>
            <p className="section-kicker">Cover letter / 求职信</p>
            <h2>{en ? "Your letter" : "你的求职信"}</h2>
            {(application.coverLetter ?? "").split(/\n+/).filter(Boolean).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
          {answers.results.length > 0 && (
            <section>
              <p className="section-kicker">Screening answers / 筛选回答</p>
              <h2>{en ? "Your answers" : "你的回答"}</h2>
              <dl className="answer-list">
                {answers.results.map((answer) => (
                  <div key={answer.prompt}>
                    <dt>{answer.prompt}</dt>
                    <dd>{answer.answer}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
        <aside>
          <span className={`status-label status-${application.status}`}>
            {submitted ? (en ? "Submitted" : "已提交") : en ? "Draft" : "草稿"}
          </span>
          {submitted ? (
            <>
              <h2>{stageLabel(application.stage, en)}</h2>
              <p>{en ? "Recruiter status updates appear in the timeline below." : "招聘方的状态更新会显示在下方时间线。"}</p>
              {canWithdraw && (
                <form action={`/api/applications/${application.id}/withdraw`} method="post">
                  <label className="checkbox-row">
                    <input type="checkbox" name="confirm" required />
                    <span>{en ? "I understand this withdrawal cannot be undone." : "我确认撤回后不能直接恢复。"}</span>
                  </label>
                  <button className="button button-outline" type="submit">{en ? "Withdraw application" : "撤回申请"}</button>
                </form>
              )}
            </>
          ) : (
            <>
              <h2>{en ? "Ready to submit?" : "确认提交？"}</h2>
              <p>
                {accepting
                  ? en
                    ? "Submitting authorizes this organization to access the selected resume."
                    : "提交即代表你授权该组织访问所选简历。"
                  : en
                    ? "The job no longer accepts applications."
                    : "该职位已停止接受申请。"}
              </p>
              <form action={`/api/applications/${application.id}/submit`} method="post">
                <SubmitButton
                  className="button button-accent"
                  pendingLabel={en ? "Submitting…" : "提交中…"}
                  disabled={!accepting || !application.resumeId}
                >
                  {en ? "Submit application" : "正式提交申请"}
                </SubmitButton>
              </form>
              <Link href={`/dashboard/seeker/applications/new?job=${application.jobId}`}>
                {en ? "Edit draft" : "返回修改草稿"}
              </Link>
            </>
          )}
        </aside>
      </section>
      {submitted && (
        <section className="dashboard-panel application-timeline">
          <div className="dashboard-panel-heading"><h2>{en ? "Status history" : "状态历史"}</h2></div>
          <ol>
            {events.results.map((event) => (
              <li key={`${event.eventType}-${event.createdAt}`}>
                <span aria-hidden="true" />
                <div>
                  <strong>{eventLabel(event.eventType, event.toValue, en)}</strong>
                  <time dateTime={event.createdAt}>{formatDate(event.createdAt, locale)}</time>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function stageLabel(stage: string, en: boolean) {
  const labels: Record<string, [string, string]> = {
    new: ["申请已收到", "Application received"],
    reviewing: ["招聘方审核中", "Under review"],
    shortlisted: ["已进入候选名单", "Shortlisted"],
    interview: ["面试阶段", "Interview stage"],
    offer: ["录用意向阶段", "Offer stage"],
    hired: ["已录用", "Hired"],
    rejected: ["本轮未录用", "Not selected"],
    withdrawn: ["已撤回", "Withdrawn"],
  };
  return labels[stage]?.[en ? 1 : 0] ?? stage;
}

function eventLabel(type: string, value: string | null, en: boolean) {
  if (type === "submitted") return en ? "Application submitted" : "申请已提交";
  if (type === "withdrawn") return en ? "Application withdrawn" : "申请已撤回";
  if (type === "stage_changed") return stageLabel(value ?? "", en);
  return en ? "Draft saved" : "申请草稿已保存";
}
