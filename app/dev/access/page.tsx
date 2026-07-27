import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default function DevelopmentAccessPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <main id="main-content" className="page-shell">
      <div className="container dev-access">
        <p className="section-kicker">Local development only</p>
        <h1>进入真实数据库角色流程</h1>
        <p>这些入口只在本地开发环境存在。它们创建明确标注的 Demo 账户和服务端会话，用于验证权限与完整流程；生产构建返回 404。</p>
        <div>
          {[
            ["seeker", "求职者 Demo", "档案、私有简历、收藏与申请"],
            ["recruiter", "招聘方 Demo", "组织验证、职位发布与申请管线"],
            ["admin", "管理员 Demo", "人工审核、举报、分类与审计"],
          ].map(([role, title, body]) => (
            <form action="/api/dev/access" method="post" key={role}>
              <input type="hidden" name="role" value={role} />
              <h2>{title}</h2>
              <p>{body}</p>
              <button className="button button-dark" type="submit">以此角色进入</button>
            </form>
          ))}
        </div>
      </div>
    </main>
  );
}
