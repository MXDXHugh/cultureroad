import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

export default async function SeekerDashboardPage() {
  const [user, { locale }] = await Promise.all([
    requireUser("/dashboard/seeker", ["seeker"]),
    getDictionary(),
  ]);
  const db = await ensureDatabase();
  const [profile, saved, applications, resumes] = await Promise.all([
    db
      .prepare(
        `SELECT professional_title AS professionalTitle, bio, city, skills_json AS skillsJson
         FROM seeker_profiles WHERE user_id = ?`,
      )
      .bind(user.id)
      .first<{ professionalTitle: string | null; bio: string | null; city: string | null; skillsJson: string }>(),
    db
      .prepare("SELECT COUNT(*) AS count FROM saved_jobs WHERE user_id = ?")
      .bind(user.id)
      .first<{ count: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS total,
         SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS drafts,
         SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) AS submitted
         FROM applications WHERE seeker_user_id = ?`,
      )
      .bind(user.id)
      .first<{ total: number; drafts: number; submitted: number }>(),
    db
      .prepare("SELECT COUNT(*) AS count FROM resumes WHERE user_id = ? AND deleted_at IS NULL")
      .bind(user.id)
      .first<{ count: number }>(),
  ]);
  const completion = [profile?.professionalTitle, profile?.bio, profile?.city, Number(resumes?.count) > 0]
    .filter(Boolean).length * 25;
  const en = locale === "en";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Seeker workspace</p>
          <h1>{en ? `Welcome, ${user.displayName}` : `${user.displayName}，欢迎回来`}</h1>
        </div>
        <Link className="button button-dark" href="/jobs">
          {en ? "Search jobs" : "搜索职位"}
        </Link>
      </header>
      <section className="metric-grid" aria-label={en ? "Overview metrics" : "概览数据"}>
        <article>
          <span>{en ? "Profile complete" : "档案完成度"}</span>
          <strong>{completion}%</strong>
        </article>
        <article>
          <span>{en ? "Saved jobs" : "收藏职位"}</span>
          <strong>{Number(saved?.count ?? 0)}</strong>
        </article>
        <article>
          <span>{en ? "Submitted applications" : "已提交申请"}</span>
          <strong>{Number(applications?.submitted ?? 0)}</strong>
        </article>
        <article>
          <span>{en ? "Draft applications" : "申请草稿"}</span>
          <strong>{Number(applications?.drafts ?? 0)}</strong>
        </article>
      </section>
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <h2>{en ? "Next useful actions" : "接下来可以做什么"}</h2>
        </div>
        <ol className="action-list">
          {completion < 100 && (
            <li>
              <span>01</span>
              <div>
                <h3>{en ? "Complete your protected profile" : "完善受保护的职业档案"}</h3>
                <p>
                  {en
                    ? "Profiles default to application-only visibility."
                    : "档案默认仅在申请时可见，不会自动公开。"}
                </p>
              </div>
              <Link className="arrow-link" href="/dashboard/seeker/profile">
                {en ? "Continue" : "继续"} →
              </Link>
            </li>
          )}
          <li>
            <span>02</span>
            <div>
              <h3>{en ? "Add a PDF resume" : "添加 PDF 简历"}</h3>
              <p>
                {en
                  ? "Stored privately and shared only with authorized employers."
                  : "私有保存，仅向获得授权的招聘组织提供。"}
              </p>
            </div>
            <Link className="arrow-link" href="/dashboard/seeker/resumes">
              {en ? "Manage resumes" : "管理简历"} →
            </Link>
          </li>
          <li>
            <span>03</span>
            <div>
              <h3>{en ? "Review application timelines" : "查看申请状态时间线"}</h3>
              <p>{en ? "Internal recruiter notes remain private." : "招聘团队内部备注不会向你显示。"}</p>
            </div>
            <Link className="arrow-link" href="/dashboard/seeker/applications">
              {en ? "View applications" : "查看申请"} →
            </Link>
          </li>
        </ol>
      </section>
    </>
  );
}
