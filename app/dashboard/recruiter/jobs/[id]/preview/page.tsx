import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { requireOrganizationRole, requireUser } from "@/lib/auth";
import { formatDate, formatSalary } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function RecruiterJobPreviewPage({ params, searchParams }: Props) {
  const { id } = await params;
  const [user, { locale }, query] = await Promise.all([
    requireUser(`/dashboard/recruiter/jobs/${id}/preview`, ["recruiter"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const job = await db
    .prepare(
      `SELECT j.*, o.name AS organizationName, o.verification_status AS organizationVerification,
       f.name_zh AS functionZh, f.name_en AS functionEn
       FROM jobs j JOIN organizations o ON o.id = j.organization_id
       JOIN job_functions f ON f.id = j.function_id WHERE j.id = ? LIMIT 1`,
    )
    .bind(id)
    .first<Record<string, string | number | null> & {
      organization_id: string;
      organizationName: string;
      organizationVerification: string;
      functionZh: string;
      functionEn: string;
    }>();
  const en = locale === "en";
  if (!job) return <div className="empty-state"><h1>{en ? "Job not found" : "职位不存在"}</h1></div>;
  const membership = await requireOrganizationRole(user.id, job.organization_id, ["owner", "admin", "recruiter", "viewer"]);
  const canManage = membership.role !== "viewer";
  const canAppeal = ["owner", "admin"].includes(membership.role);
  const status = String(job.status);
  const moderation = await db
    .prepare(
      `SELECT status, risk_flags_json AS riskFlagsJson, resolution_reason AS resolutionReason
       FROM moderation_cases WHERE target_type = 'job' AND target_id = ?
       ORDER BY datetime(created_at) DESC LIMIT 1`,
    )
    .bind(id)
    .first<{ status: string; riskFlagsJson: string; resolutionReason: string | null }>();
  const riskFlags = safeJsonArray(moderation?.riskFlagsJson);
  const created = query.created === "1";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <Link className="back-link" href="/dashboard/recruiter/jobs">
            ← {en ? "Back to job management" : "返回职位管理"}
          </Link>
          <p className="section-kicker">Job preview</p>
          <h1>{String(job.title)}</h1>
          <p>{job.organizationName}</p>
        </div>
        <span className={`status-label status-${status}`}>{status}</span>
      </header>
      {created && <div className="status-message">{status === "submitted" ? (en ? "Submitted for human review." : "职位已提交人工审核。") : (en ? "Draft saved." : "草稿已保存。")}</div>}
      {query.updated === "1" && <div className="status-message" role="status">{en ? "Job draft updated." : "职位草稿已更新。"}</div>}
      {query.appealed === "1" && <div className="status-message" role="status">{en ? "Appeal submitted for human review." : "申诉已提交人工复核。"}</div>}
      {moderation?.resolutionReason && <div className="draft-notice"><strong>{en ? "Reviewer note" : "审核理由"}</strong><p>{moderation.resolutionReason}</p></div>}
      <section className="preview-sheet">
        <div className="preview-title">
          <p className="section-kicker">{en ? job.functionEn : job.functionZh}</p>
          <h2>{String(job.title)}</h2>
          <p>{job.organizationName}</p>
        </div>
        <dl className="preview-facts">
          <div><dt>{en ? "Salary" : "薪酬"}</dt><dd>{formatSalary(Number(job.salary_min), Number(job.salary_max), String(job.currency), String(job.pay_period), locale)}</dd></div>
          <div><dt>{en ? "Location" : "地点"}</dt><dd>{String(job.city || "")}, {String(job.country)} · {String(job.work_mode)}</dd></div>
          <div><dt>{en ? "Deadline" : "截止"}</dt><dd>{formatDate(String(job.application_deadline), locale)}</dd></div>
          <div><dt>{en ? "Application method" : "申请方式"}</dt><dd>{String(job.application_method)}</dd></div>
        </dl>
        {[
          ["01", en ? "Summary" : "职位概述", job.summary],
          ["02", en ? "Responsibilities" : "工作职责", job.responsibilities],
          ["03", en ? "Essential criteria" : "必备条件", job.requirements],
          ["04", en ? "Desirable criteria" : "加分条件", job.preferred_qualifications],
          ["05", en ? "Benefits" : "福利", job.benefits],
          ["06", en ? "Hiring process" : "招聘流程", job.hiring_process],
          ["07", en ? "Accessibility and equity" : "无障碍与多元", `${String(job.accessibility_support || "")}\n${String(job.edi_statement || "")}`],
        ].filter(([, , body]) => body).map(([number, title, body]) => (
          <section key={String(number)}>
            <div><span>{String(number)}</span><h3>{String(title)}</h3></div>
            <p>{String(body)}</p>
          </section>
        ))}
      </section>
      {riskFlags.length > 0 && (
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading"><h2>{en ? "Automated risk signals" : "自动风险提示"}</h2><span>{riskFlags.length}</span></div>
          <ul className="risk-list">
            {riskFlags.map((flag, index) => <li key={index}><strong>{String(flag.code ?? "risk")}</strong><span>{String(flag.message ?? "")}</span></li>)}
          </ul>
          <p>{en ? "Signals support reviewers and do not make the final decision." : "风险提示仅辅助管理员，不会自动作出最终拒绝。"}</p>
        </section>
      )}
      <div className="preview-actions">
        {canManage && ["draft", "changes_requested", "rejected"].includes(status) && (
          <Link className="button button-outline" href={`/dashboard/recruiter/jobs/${id}/edit`}>
            {en ? "Edit job" : "编辑职位"}
          </Link>
        )}
        {status === "published" && <Link className="button button-outline" href={`/jobs/${String(job.slug)}`}>{en ? "View public job" : "查看公开职位"} ↗</Link>}
        {canManage && ["draft", "changes_requested"].includes(status) && (
          <form action={`/api/jobs/${id}/transition`} method="post">
            <input type="hidden" name="toStatus" value="submitted" />
            <input type="hidden" name="reason" value="Recruiter submitted after preview" />
            <button className="button button-accent" type="submit">{en ? "Submit for review" : "提交审核"}</button>
          </form>
        )}
        {canManage && status === "submitted" && (
          <form action={`/api/jobs/${id}/transition`} method="post">
            <input type="hidden" name="toStatus" value="draft" />
            <input type="hidden" name="reason" value="Recruiter withdrew review request" />
            <button className="button button-outline" type="submit">{en ? "Withdraw review" : "撤回审核"}</button>
          </form>
        )}
        {canManage && status === "published" && (
          <form action={`/api/jobs/${id}/transition`} method="post">
            <input type="hidden" name="toStatus" value="paused" />
            <input type="hidden" name="reason" value="Recruiter paused applications" />
            <button className="button button-outline" type="submit">{en ? "Pause applications" : "暂停申请"}</button>
          </form>
        )}
        {canManage && status === "paused" && (
          <form action={`/api/jobs/${id}/transition`} method="post">
            <input type="hidden" name="toStatus" value="published" />
            <input type="hidden" name="reason" value="Recruiter resumed applications" />
            <button className="button button-accent" type="submit">{en ? "Resume applications" : "恢复申请"}</button>
          </form>
        )}
        {canManage && ["published", "paused"].includes(status) && (
          <form action={`/api/jobs/${id}/transition`} method="post">
            <input type="hidden" name="toStatus" value="closed" />
            <input type="hidden" name="reason" value="Recruiter closed job" />
            <button className="button button-outline" type="submit">{en ? "Close job" : "关闭职位"}</button>
          </form>
        )}
        {canManage && ["closed", "expired"].includes(status) && (
          <form action={`/api/jobs/${id}/transition`} method="post">
            <input type="hidden" name="toStatus" value="archived" />
            <input type="hidden" name="reason" value="Recruiter archived completed job" />
            <button className="button button-outline" type="submit">{en ? "Archive" : "归档"}</button>
          </form>
        )}
        {canManage && ["closed", "expired", "archived", "rejected"].includes(status) && (
          <form action={`/api/jobs/${id}/transition`} method="post">
            <input type="hidden" name="toStatus" value="draft" />
            <input type="hidden" name="reason" value="Recruiter reopened job as draft for re-review" />
            <button className="button button-outline" type="submit">{en ? "Reopen as draft" : "重新打开为草稿"}</button>
          </form>
        )}
        {canManage && <form action={`/api/jobs/${id}/duplicate`} method="post">
          <button className="button button-outline" type="submit">{en ? "Duplicate as draft" : "复制为草稿"}</button>
        </form>}
      </div>
      {canAppeal && ["rejected", "suspended"].includes(status) && (
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading"><h2>{en ? "Request an appeal" : "申请人工复核"}</h2></div>
          <form className="dashboard-form compact-form" action="/api/moderation/appeal" method="post">
            <input type="hidden" name="targetType" value="job" />
            <input type="hidden" name="targetId" value={id} />
            <div className="form-field">
              <label htmlFor={`appeal-${id}`}>{en ? "New evidence or reason" : "申诉理由或补充材料说明"}</label>
              <textarea id={`appeal-${id}`} name="reason" minLength={20} required />
            </div>
            <button className="button button-outline" type="submit">{en ? "Submit appeal" : "提交申诉"}</button>
          </form>
        </section>
      )}
    </>
  );
}

function safeJsonArray(value?: string) {
  try {
    const parsed = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? (parsed as Array<Record<string, unknown>>) : [];
  } catch {
    return [];
  }
}
