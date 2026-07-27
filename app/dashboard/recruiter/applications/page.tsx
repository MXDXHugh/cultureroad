import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { requireOrganizationRole, requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RecruiterApplicationsPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/recruiter/applications", ["recruiter"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const memberships = await db
    .prepare(
      `SELECT organization_id AS organizationId, role FROM organization_members
       WHERE user_id = ? AND accepted_at IS NOT NULL`,
    )
    .bind(user.id)
    .all<{ organizationId: string; role: string }>();
  const organizationIds = memberships.results.map((item) => item.organizationId);
  const en = locale === "en";
  if (!organizationIds.length) {
    return <div className="empty-state"><h1>{en ? "Join an organization first." : "请先加入组织。"}</h1></div>;
  }
  const stage = typeof params.stage === "string" ? params.stage : "";
  const jobId = typeof params.job === "string" ? params.job : "";
  const selectedId = typeof params.application === "string" ? params.application : "";
  const where = [`j.organization_id IN (${organizationIds.map(() => "?").join(",")})`, "a.status = 'submitted'"];
  const bindings: unknown[] = [...organizationIds];
  if (stage) { where.push("a.stage = ?"); bindings.push(stage); }
  if (jobId) { where.push("j.id = ?"); bindings.push(jobId); }
  const applications = await db
    .prepare(
      `SELECT a.id, a.stage, a.submitted_at AS submittedAt, j.id AS jobId,
       j.organization_id AS organizationId, j.title AS jobTitle,
       p.display_name AS seekerName, u.email AS seekerEmail, o.name AS organizationName
       FROM applications a JOIN jobs j ON j.id = a.job_id
       JOIN organizations o ON o.id = j.organization_id
       JOIN users u ON u.id = a.seeker_user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE ${where.join(" AND ")}
       ORDER BY CASE a.stage WHEN 'new' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END,
       datetime(a.submitted_at) DESC`,
    )
    .bind(...bindings)
    .all<{
      id: string; stage: string; submittedAt: string; jobId: string; organizationId: string; jobTitle: string;
      seekerName: string; seekerEmail: string; organizationName: string;
    }>();
  const jobs = await db
    .prepare(
      `SELECT id, title FROM jobs WHERE organization_id IN (${organizationIds.map(() => "?").join(",")})
       ORDER BY datetime(created_at) DESC`,
    )
    .bind(...organizationIds)
    .all<{ id: string; title: string }>();
  const selected = selectedId
    ? await db
        .prepare(
          `SELECT a.id, a.stage, a.cover_letter AS coverLetter, a.resume_id AS resumeId,
           a.submitted_at AS submittedAt, j.id AS jobId, j.title AS jobTitle,
           j.organization_id AS organizationId, p.display_name AS seekerName,
           u.email AS seekerEmail, s.professional_title AS professionalTitle,
           s.city, s.country, r.name AS resumeName
           FROM applications a JOIN jobs j ON j.id = a.job_id
           JOIN users u ON u.id = a.seeker_user_id
           LEFT JOIN user_profiles p ON p.user_id = u.id
           LEFT JOIN seeker_profiles s ON s.user_id = u.id
           LEFT JOIN resumes r ON r.id = a.resume_id
           WHERE a.id = ? AND a.status = 'submitted'
             AND j.organization_id IN (${organizationIds.map(() => "?").join(",")})
           LIMIT 1`,
        )
        .bind(selectedId, ...organizationIds)
        .first<{
          id: string; stage: string; coverLetter: string; resumeId: string; submittedAt: string;
          jobId: string; jobTitle: string; organizationId: string; seekerName: string;
          seekerEmail: string; professionalTitle: string | null; city: string | null;
          country: string | null; resumeName: string;
        }>()
    : null;
  const selectedMembership = selected
    ? await requireOrganizationRole(user.id, selected.organizationId, ["owner", "admin", "recruiter", "viewer"])
    : null;
  const canManageSelected = selectedMembership ? selectedMembership.role !== "viewer" : false;
  const canExport = memberships.results.some((membership) => membership.role !== "viewer");
  const manageableOrganizationIds = new Set(
    memberships.results
      .filter((membership) => membership.role !== "viewer")
      .map((membership) => membership.organizationId),
  );
  const manageableApplications = applications.results.filter((application) =>
    manageableOrganizationIds.has(application.organizationId),
  );
  const notes = selected
    ? await db
        .prepare(
          `SELECT n.id, n.body, n.created_at AS createdAt, p.display_name AS authorName
           FROM recruiter_notes n JOIN user_profiles p ON p.user_id = n.author_user_id
           WHERE n.application_id = ? ORDER BY datetime(n.created_at) DESC`,
        )
        .bind(selected.id)
        .all<{ id: string; body: string; createdAt: string; authorName: string }>()
    : { results: [] as Array<{ id: string; body: string; createdAt: string; authorName: string }> };
  const answers = selected
    ? await db
        .prepare(
          `SELECT q.prompt, a.answer FROM application_answers a
           JOIN screening_questions q ON q.id = a.question_id
           WHERE a.application_id = ? ORDER BY q.sort_order`,
        )
        .bind(selected.id)
        .all<{ prompt: string; answer: string }>()
    : { results: [] as Array<{ prompt: string; answer: string }> };

  return (
    <>
      <header className="dashboard-header">
        <div><p className="section-kicker">Applicant pipeline</p><h1>{en ? "Applications" : "申请者管线"}</h1></div>
        {canExport && <a className="button button-outline" href="/api/recruiter/applications/export">{en ? "Export permitted CSV" : "导出权限范围内 CSV"}</a>}
      </header>
      <form className="pipeline-filters" action="/dashboard/recruiter/applications" method="get">
        <div className="form-field">
          <label htmlFor="job">{en ? "Job" : "职位"}</label>
          <select id="job" name="job" defaultValue={jobId}>
            <option value="">{en ? "All jobs" : "全部职位"}</option>
            {jobs.results.map((job) => <option value={job.id} key={job.id}>{job.title}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="stage">{en ? "Stage" : "阶段"}</label>
          <select id="stage" name="stage" defaultValue={stage}>
            <option value="">{en ? "All stages" : "全部阶段"}</option>
            {["new", "reviewing", "shortlisted", "interview", "offer", "hired", "rejected", "withdrawn"].map((value) => <option key={value}>{value}</option>)}
          </select>
        </div>
        <button className="button button-dark" type="submit">{en ? "Filter" : "筛选"}</button>
      </form>
      {params.bulkUpdated === "1" && <div className="status-message" role="status">{en ? "Applications updated and notifications queued." : "申请阶段已批量更新，并已生成通知。"}</div>}
      {manageableApplications.length > 0 && (
        <details className="dashboard-panel inline-details">
          <summary>{en ? "Bulk move applications" : "批量移动申请阶段"}</summary>
          <form className="dashboard-form compact-form" action="/api/recruiter/applications/bulk-stage" method="post">
            <div className="form-field">
              <label htmlFor="bulkApplications">{en ? "Applications" : "申请"}</label>
              <select id="bulkApplications" name="applicationId" multiple size={Math.min(8, Math.max(3, manageableApplications.length))} required>
                {manageableApplications.map((application) => <option value={application.id} key={application.id}>{application.seekerName} · {application.jobTitle} · {application.stage}</option>)}
              </select>
              <small>{en ? "Hold Ctrl/Command to select more than one." : "按住 Ctrl/Command 可多选。"}</small>
            </div>
            <div className="form-field"><label htmlFor="bulkStage">{en ? "New stage" : "新阶段"}</label><select id="bulkStage" name="stage">{["new", "reviewing", "shortlisted", "interview", "offer", "hired", "rejected"].map((value) => <option key={value}>{value}</option>)}</select></div>
            <div className="form-field"><label htmlFor="bulkReason">{en ? "Applicant-facing reason" : "面向申请者的理由"}</label><textarea id="bulkReason" name="reason" minLength={5} required /></div>
            <label className="checkbox-row"><input type="checkbox" name="confirm" /><span>{en ? "Confirm important offer, hired or rejected changes." : "确认 Offer、录用或拒绝等重要变更。"}</span></label>
            <button className="button button-accent" type="submit">{en ? "Update selected applications" : "更新所选申请"}</button>
          </form>
        </details>
      )}
      <div className={`pipeline-layout ${selected ? "with-detail" : ""}`}>
        <section className="pipeline-list" aria-label={en ? "Application list" : "申请者列表"}>
          <div className="dashboard-panel-heading"><h2>{applications.results.length} {en ? "applications" : "份申请"}</h2></div>
          {applications.results.map((application) => (
            <Link
              key={application.id}
              className={application.id === selectedId ? "selected" : ""}
              href={`/dashboard/recruiter/applications?application=${application.id}${stage ? `&stage=${stage}` : ""}${jobId ? `&job=${jobId}` : ""}`}
            >
              <div>
                <strong>{application.seekerName}</strong>
                <span>{application.jobTitle}</span>
              </div>
              <div>
                <span className={`status-label status-${application.stage}`}>{application.stage}</span>
                <small>{formatDate(application.submittedAt, locale)}</small>
              </div>
            </Link>
          ))}
          {!applications.results.length && <div className="empty-state"><h2>{en ? "No matching applications" : "没有匹配的申请"}</h2></div>}
        </section>
        {selected && (
          <aside className="application-review-panel">
            <header>
              <p className="section-kicker">Application review</p>
              <h2>{selected.seekerName}</h2>
              <p>{selected.professionalTitle} · {selected.city}, {selected.country}</p>
            </header>
            <dl>
              <div><dt>{en ? "Job" : "职位"}</dt><dd>{selected.jobTitle}</dd></div>
              <div><dt>{en ? "Email" : "邮箱"}</dt><dd>{selected.seekerEmail}</dd></div>
              <div><dt>{en ? "Resume" : "简历"}</dt><dd><a href={`/api/private-files/resumes/${selected.resumeId}`}>{selected.resumeName} ↗</a></dd></div>
            </dl>
            <section>
              <h3>{en ? "Cover letter" : "求职信"}</h3>
              <p>{selected.coverLetter}</p>
            </section>
            {answers.results.length > 0 && (
              <section>
                <h3>{en ? "Screening answers" : "筛选问题回答"}</h3>
                <dl>
                  {answers.results.map((answer) => (
                    <div key={answer.prompt}>
                      <dt>{answer.prompt}</dt>
                      <dd>{answer.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {canManageSelected && <section>
              <h3>{en ? "Move stage" : "移动阶段"}</h3>
              <form action={`/api/recruiter/applications/${selected.id}/stage`} method="post">
                <div className="form-field">
                  <label htmlFor="nextStage">{en ? "New stage" : "新阶段"}</label>
                  <select id="nextStage" name="stage" defaultValue={selected.stage}>
                    {["new", "reviewing", "shortlisted", "interview", "offer", "hired", "rejected"].map((value) => <option key={value}>{value}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="reason">{en ? "Applicant-facing reason / context" : "面向申请者的理由 / 说明"}</label>
                  <textarea id="reason" name="reason" minLength={5} required />
                </div>
                <label className="checkbox-row"><input type="checkbox" name="confirm" /><span>{en ? "Confirm important stage changes (offer, hired or rejected)" : "确认重要阶段变更（Offer、录用或拒绝）"}</span></label>
                <button className="button button-accent" type="submit">{en ? "Update and notify" : "更新并通知申请者"}</button>
              </form>
            </section>}
            <section className="internal-notes">
              <h3>{en ? "Internal notes" : "团队内部备注"}</h3>
              <p className="field-help">{en ? "Never visible to the applicant." : "这些内容永远不会向申请者显示。"}</p>
              {canManageSelected && <form action={`/api/recruiter/applications/${selected.id}/notes`} method="post">
                <div className="form-field"><label htmlFor="note">{en ? "Add note" : "添加备注"}</label><textarea id="note" name="body" required /></div>
                <button className="button button-outline" type="submit">{en ? "Add private note" : "添加私有备注"}</button>
              </form>}
              <ul>
                {notes.results.map((note) => <li key={note.id}><p>{note.body}</p><small>{note.authorName} · {formatDate(note.createdAt, locale)}</small></li>)}
              </ul>
            </section>
          </aside>
        )}
      </div>
    </>
  );
}
