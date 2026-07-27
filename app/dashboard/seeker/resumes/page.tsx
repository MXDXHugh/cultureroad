import { ensureDatabase } from "@/db/bootstrap";
import Image from "next/image";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

type ResumeRow = {
  id: string;
  name: string;
  originalName: string;
  sizeBytes: number;
  isDefault: number;
  createdAt: string;
};

type PortfolioRow = {
  id: string;
  title: string;
  role: string | null;
  year: number | null;
  description: string;
  skillsJson: string;
  imageKeysJson: string;
  videoUrl: string | null;
  externalUrl: string | null;
};

export default async function ResumesPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/seeker/resumes", ["seeker"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const [resumes, portfolio] = await Promise.all([
    db
      .prepare(
        `SELECT id, name, original_name AS originalName, size_bytes AS sizeBytes,
         is_default AS isDefault, created_at AS createdAt
         FROM resumes WHERE user_id = ? AND deleted_at IS NULL
         ORDER BY is_default DESC, datetime(created_at) DESC`,
      )
      .bind(user.id)
      .all<ResumeRow>(),
    db
      .prepare(
        `SELECT id, title, role, year, description, skills_json AS skillsJson,
         image_keys_json AS imageKeysJson, video_url AS videoUrl, external_url AS externalUrl
         FROM portfolio_items WHERE user_id = ?
         ORDER BY sort_order ASC, datetime(created_at) DESC`,
      )
      .bind(user.id)
      .all<PortfolioRow>(),
  ]);
  const en = locale === "en";
  const error = typeof params.error === "string" ? params.error : "";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Private documents</p>
          <h1>{en ? "Resumes and portfolio" : "简历与作品集"}</h1>
        </div>
        <p>{en ? "Private by default · authorized access only" : "默认私密 · 仅限获授权访问"}</p>
      </header>
      {params.uploaded === "1" && <div className="status-message" role="status">{en ? "Resume uploaded." : "简历已上传。"}</div>}
      {typeof params.updated === "string" && <div className="status-message" role="status">{en ? "Resume changes saved." : "简历变更已保存。"}</div>}
      {typeof params.portfolio === "string" && <div className="status-message" role="status">{en ? "Portfolio changes saved." : "作品集变更已保存。"}</div>}
      {error && <div className="status-message status-message-error" role="alert">{error}</div>}

      <section className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <h2>{en ? "Upload a resume" : "上传简历"}</h2>
        </div>
        <form className="inline-upload-form" action="/api/seeker/resumes" method="post" encType="multipart/form-data">
          <div className="form-field">
            <label htmlFor="resumeName">{en ? "Version name" : "版本名称"}</label>
            <input id="resumeName" name="name" placeholder={en ? "Curatorial CV · July 2026" : "策展方向简历 · 2026 年 7 月"} required />
          </div>
          <div className="form-field">
            <label htmlFor="resumeFile">{en ? "PDF file" : "PDF 文件"}</label>
            <input id="resumeFile" name="file" type="file" accept="application/pdf,.pdf" required />
            <small>{en ? "PDF · max 5 MB · private object storage" : "PDF · 最大 5 MB · 私有对象存储"}</small>
          </div>
          <label className="checkbox-row">
            <input type="checkbox" name="isDefault" defaultChecked />
            <span>{en ? "Use as default resume" : "设为默认简历"}</span>
          </label>
          <SubmitButton pendingLabel={en ? "Uploading…" : "上传中…"}>{en ? "Upload privately" : "私密上传"}</SubmitButton>
        </form>
      </section>

      <section className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <h2>{en ? "Saved resumes" : "已保存简历"}</h2>
          <span>{resumes.results.length}</span>
        </div>
        {resumes.results.length ? (
          <ul className="data-list">
            {resumes.results.map((resume) => (
              <li key={resume.id}>
                <div>
                  <h3>
                    {resume.name}{" "}
                    {resume.isDefault ? <span className="status-label status-active">{en ? "Default" : "默认"}</span> : null}
                  </h3>
                  <p>{resume.originalName} · {(resume.sizeBytes / 1024).toFixed(0)} KB · {formatDate(resume.createdAt, locale)}</p>
                </div>
                <div className="resume-actions">
                  <a className="arrow-link" href={`/api/private-files/resumes/${resume.id}`}>
                    {en ? "Secure view" : "安全查看"} →
                  </a>
                  <form action="/api/seeker/resumes" method="post" className="inline-action-form">
                    <input type="hidden" name="operation" value="rename" />
                    <input type="hidden" name="resumeId" value={resume.id} />
                    <label className="sr-only" htmlFor={`resume-name-${resume.id}`}>{en ? "Rename resume" : "重命名简历"}</label>
                    <input id={`resume-name-${resume.id}`} name="name" defaultValue={resume.name} minLength={2} required />
                    <button className="text-button" type="submit">{en ? "Rename" : "重命名"}</button>
                  </form>
                  {!resume.isDefault && (
                    <form action="/api/seeker/resumes" method="post">
                      <input type="hidden" name="operation" value="set_default" />
                      <input type="hidden" name="resumeId" value={resume.id} />
                      <button className="text-button" type="submit">{en ? "Make default" : "设为默认"}</button>
                    </form>
                  )}
                  <details className="inline-details">
                    <summary>{en ? "Replace PDF" : "替换 PDF"}</summary>
                    <form action="/api/seeker/resumes" method="post" encType="multipart/form-data" className="inline-upload-form compact-form">
                      <input type="hidden" name="operation" value="replace" />
                      <input type="hidden" name="resumeId" value={resume.id} />
                      <div className="form-field">
                        <label htmlFor={`replace-name-${resume.id}`}>{en ? "Version name" : "版本名称"}</label>
                        <input id={`replace-name-${resume.id}`} name="name" defaultValue={resume.name} required />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`replace-file-${resume.id}`}>{en ? "New PDF" : "新 PDF 文件"}</label>
                        <input id={`replace-file-${resume.id}`} name="file" type="file" accept="application/pdf,.pdf" required />
                      </div>
                      <button className="button button-outline" type="submit">{en ? "Replace securely" : "安全替换"}</button>
                    </form>
                  </details>
                  <details className="inline-details danger-details">
                    <summary>{en ? "Delete" : "删除"}</summary>
                    <form action="/api/seeker/resumes" method="post">
                      <input type="hidden" name="operation" value="delete" />
                      <input type="hidden" name="resumeId" value={resume.id} />
                      <label className="checkbox-row">
                        <input type="checkbox" name="confirm" required />
                        <span>{en ? "Confirm deletion of this unsubmitted resume." : "确认删除这份未随正式申请提交的简历。"}</span>
                      </label>
                      <button className="button button-outline" type="submit">{en ? "Delete resume" : "删除简历"}</button>
                    </form>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state">
            <h2>{en ? "No resumes yet" : "尚未上传简历"}</h2>
            <p>{en ? "Add one before starting an internal application." : "开始内部申请前，请先添加一份简历。"}</p>
          </div>
        )}
      </section>

      <section className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <h2>{en ? "Portfolio items" : "作品集条目"}</h2>
          <span>{portfolio.results.length}</span>
        </div>
        <form className="dashboard-form compact-form" action="/api/seeker/portfolio" method="post" encType="multipart/form-data">
          <input type="hidden" name="operation" value="create" />
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="portfolioTitle">{en ? "Project title" : "项目标题"}</label>
              <input id="portfolioTitle" name="title" required />
            </div>
            <div className="form-field">
              <label htmlFor="portfolioRole">{en ? "Your role" : "你的角色"}</label>
              <input id="portfolioRole" name="role" />
            </div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="portfolioYear">{en ? "Year" : "年份"}</label>
              <input id="portfolioYear" name="year" type="number" min="1900" max="2100" />
            </div>
            <div className="form-field">
              <label htmlFor="portfolioSort">{en ? "Sort order" : "排序"}</label>
              <input id="portfolioSort" name="sortOrder" type="number" min="0" max="999" defaultValue="0" />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="portfolioDescription">{en ? "Project description" : "项目说明"}</label>
            <textarea id="portfolioDescription" name="description" minLength={20} required />
          </div>
          <div className="form-field">
            <label htmlFor="portfolioSkills">{en ? "Skills, comma separated" : "技能（逗号分隔）"}</label>
            <input id="portfolioSkills" name="skills" />
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="portfolioImage">{en ? "Private project image" : "私有项目图片"}</label>
              <input id="portfolioImage" name="image" type="file" accept="image/jpeg,image/png,image/webp" />
              <small>{en ? "JPEG, PNG or WebP · max 5 MB" : "JPEG、PNG 或 WebP · 最大 5 MB"}</small>
            </div>
            <div className="form-field">
              <label htmlFor="portfolioVideo">{en ? "Video URL" : "视频链接"}</label>
              <input id="portfolioVideo" name="videoUrl" type="url" />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="portfolioExternal">{en ? "External project URL" : "外部项目链接"}</label>
            <input id="portfolioExternal" name="externalUrl" type="url" />
          </div>
          <SubmitButton pendingLabel={en ? "Saving…" : "保存中…"}>{en ? "Add portfolio item" : "添加作品集条目"}</SubmitButton>
        </form>
        {portfolio.results.length ? (
          <div className="portfolio-grid">
            {portfolio.results.map((item, index) => {
              const hasImage = safeList(item.imageKeysJson).length > 0;
              return (
                <article className="portfolio-item" key={item.id}>
                  {hasImage ? (
                    <Image
                      src={`/api/private-files/portfolio/${item.id}`}
                      alt=""
                      width={960}
                      height={600}
                      unoptimized
                    />
                  ) : null}
                  <p className="section-kicker">{[item.role, item.year].filter(Boolean).join(" · ") || "Portfolio"}</p>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  {safeList(item.skillsJson).length ? <p>{safeList(item.skillsJson).join(" · ")}</p> : null}
                  <div className="review-actions">
                    {item.externalUrl ? <a className="arrow-link" href={item.externalUrl} target="_blank" rel="noreferrer">{en ? "Project" : "项目链接"} ↗</a> : null}
                    {item.videoUrl ? <a className="arrow-link" href={item.videoUrl} target="_blank" rel="noreferrer">{en ? "Video" : "视频"} ↗</a> : null}
                    <form action="/api/seeker/portfolio" method="post">
                      <input type="hidden" name="operation" value="move_up" />
                      <input type="hidden" name="itemId" value={item.id} />
                      <button className="text-button" type="submit" disabled={index === 0}>
                        {en ? "Move up" : "上移"}
                      </button>
                    </form>
                    <form action="/api/seeker/portfolio" method="post">
                      <input type="hidden" name="operation" value="move_down" />
                      <input type="hidden" name="itemId" value={item.id} />
                      <button className="text-button" type="submit" disabled={index === portfolio.results.length - 1}>
                        {en ? "Move down" : "下移"}
                      </button>
                    </form>
                  </div>
                  <details className="inline-details danger-details">
                    <summary>{en ? "Delete item" : "删除条目"}</summary>
                    <form action="/api/seeker/portfolio" method="post">
                      <input type="hidden" name="operation" value="delete" />
                      <input type="hidden" name="itemId" value={item.id} />
                      <label className="checkbox-row">
                        <input type="checkbox" name="confirm" required />
                        <span>{en ? "Confirm deletion, including its private image." : "确认删除条目及其私有图片。"}</span>
                      </label>
                      <button className="button button-outline" type="submit">{en ? "Delete item" : "删除条目"}</button>
                    </form>
                  </details>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="panel-copy">{en ? "No portfolio items yet." : "尚未添加作品集条目。"}</p>
        )}
      </section>
    </>
  );
}

function safeList(value?: string | null): string[] {
  try {
    const parsed = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}
