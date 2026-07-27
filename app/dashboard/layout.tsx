import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DashboardNav } from "@/components/DashboardNav";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false, noarchive: true },
};

const linksByRole = {
  seeker: [
    ["概览", "/dashboard/seeker"],
    ["职业档案", "/dashboard/seeker/profile"],
    ["简历与作品集", "/dashboard/seeker/resumes"],
    ["收藏职位", "/dashboard/seeker/saved"],
    ["申请与状态", "/dashboard/seeker/applications"],
    ["保存搜索", "/dashboard/seeker/searches"],
    ["隐私与通知", "/dashboard/seeker/privacy"],
  ],
  recruiter: [
    ["招聘概览", "/dashboard/recruiter"],
    ["组织与验证", "/dashboard/recruiter/organization"],
    ["职位管理", "/dashboard/recruiter/jobs"],
    ["发布职位", "/dashboard/recruiter/jobs/new"],
    ["申请者管线", "/dashboard/recruiter/applications"],
    ["团队成员", "/dashboard/recruiter/team"],
  ],
  admin: [
    ["平台概览", "/dashboard/admin"],
    ["组织验证", "/dashboard/admin#organizations"],
    ["职位审核", "/dashboard/admin#jobs"],
    ["举报案件", "/dashboard/admin#reports"],
    ["分类字典", "/dashboard/admin#taxonomy"],
    ["审计日志", "/dashboard/admin#audit"],
  ],
} as const;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const [user, { locale }] = await Promise.all([requireUser("/dashboard"), getDictionary()]);
  const en = locale === "en";
  const links = linksByRole[user.role];
  const localizedLinks = links.map(([label, href]) => [en ? dashboardEnglish(label) : label, href] as const);

  return (
    <main id="main-content" className="dashboard-shell">
      <div className="container dashboard-grid">
        <aside className="dashboard-sidebar">
          <div className="dashboard-identity">
            <span>{user.displayName.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{user.displayName}</strong>
              <small>
                {user.role === "seeker"
                  ? en
                    ? "Jobseeker"
                    : "求职者"
                  : user.role === "recruiter"
                    ? en
                      ? "Recruiter"
                      : "招聘方"
                    : en
                      ? "Platform admin"
                      : "平台管理员"}
              </small>
            </div>
          </div>
          <DashboardNav
            label={en ? "Dashboard navigation" : "工作台导航"}
            links={localizedLinks}
          />
          <Link className="dashboard-market-link" href="/jobs">
            ← {en ? "Back to public job market" : "返回公共职位市场"}
          </Link>
          <form action="/api/auth/sign-out" method="post">
            <button className="text-button" type="submit">
              ← {en ? "Sign out" : "退出登录"}
            </button>
          </form>
        </aside>
        <section className="dashboard-content">{children}</section>
      </div>
    </main>
  );
}

function dashboardEnglish(label: string) {
  const map: Record<string, string> = {
    概览: "Overview",
    职业档案: "Career profile",
    简历与作品集: "Resumes & portfolio",
    收藏职位: "Saved jobs",
    申请与状态: "Applications",
    保存搜索: "Saved searches",
    隐私与通知: "Privacy & notifications",
    招聘概览: "Recruiting overview",
    组织与验证: "Organization & verification",
    职位管理: "Job management",
    发布职位: "Post a job",
    申请者管线: "Applicant pipeline",
    团队成员: "Team members",
    平台概览: "Platform overview",
    组织验证: "Organization review",
    职位审核: "Job review",
    举报案件: "Reports",
    分类字典: "Taxonomy",
    审计日志: "Audit log",
  };
  return map[label] ?? label;
}
