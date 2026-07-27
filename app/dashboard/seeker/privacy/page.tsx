import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { SubmitButton } from "@/components/SubmitButton";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PrivacyPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/seeker/privacy", ["seeker"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const preferences = await db
    .prepare(
      `SELECT application_updates AS applicationUpdates, job_alerts AS jobAlerts,
       product_news AS productNews FROM email_preferences WHERE user_id = ?`,
    )
    .bind(user.id)
    .first<{ applicationUpdates: number; jobAlerts: number; productNews: number }>();
  const en = locale === "en";
  return (
    <>
      <header className="dashboard-header"><div><p className="section-kicker">Privacy controls</p><h1>{en ? "Data and notification preferences" : "个人数据与通知偏好"}</h1></div></header>
      {params.saved === "1" && <div className="status-message">{en ? "Preferences saved." : "偏好已保存。"}</div>}
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Email preferences" : "邮件通知偏好"}</h2></div>
        <form className="preferences-form" action="/api/seeker/preferences" method="post">
          <label className="checkbox-row"><input type="checkbox" name="applicationUpdates" defaultChecked={Boolean(preferences?.applicationUpdates)} /><span><strong>{en ? "Application updates" : "申请状态变化"}</strong><small>{en ? "Operational updates about applications." : "与你的申请直接相关的必要更新。"}</small></span></label>
          <label className="checkbox-row"><input type="checkbox" name="jobAlerts" defaultChecked={Boolean(preferences?.jobAlerts)} /><span><strong>{en ? "Saved-search alerts" : "保存搜索提醒"}</strong><small>{en ? "Daily or weekly matching jobs." : "每日或每周发送匹配职位。"}</small></span></label>
          <label className="checkbox-row"><input type="checkbox" name="productNews" defaultChecked={Boolean(preferences?.productNews)} /><span><strong>{en ? "Product news" : "产品动态"}</strong><small>{en ? "Optional and off by default." : "可选，默认关闭。"}</small></span></label>
          <SubmitButton pendingLabel={en ? "Saving…" : "保存中…"}>{en ? "Save preferences" : "保存偏好"}</SubmitButton>
        </form>
      </section>
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Your data" : "你的个人数据"}</h2></div>
        <div className="privacy-actions">
          <div><h3>{en ? "Download a data export" : "下载个人数据"}</h3><p>{en ? "A JSON export of account-owned records, excluding security secrets." : "导出账户所属记录，不包含密码哈希、会话令牌等安全秘密。"}</p><a className="button button-outline" href="/api/seeker/data-export">{en ? "Download export" : "下载数据"}</a></div>
          <div><h3>{en ? "Delete account" : "删除账户"}</h3><p>{en ? "Profile data is removed or anonymized; minimum audit and dispute records may be retained." : "职业档案将删除或匿名化；必要的审计与争议记录会按保留策略保存。"}</p><form action="/api/seeker/delete-account" method="post"><div className="form-field"><label htmlFor="confirmation">{en ? 'Type DELETE to confirm' : "输入 DELETE 确认"}</label><input id="confirmation" name="confirmation" required pattern="DELETE" /></div><button className="button button-outline" type="submit">{en ? "Delete account" : "删除账户"}</button></form></div>
        </div>
      </section>
    </>
  );
}
