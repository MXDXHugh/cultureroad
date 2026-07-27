import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";
import { SubmitButton } from "@/components/SubmitButton";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SavedSearchesPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/seeker/searches", ["seeker"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const searches = await db
    .prepare(
      `SELECT s.id, s.name, s.query_json AS queryJson, s.created_at AS createdAt,
       a.frequency, a.is_active AS isActive
       FROM saved_searches s LEFT JOIN job_alerts a ON a.saved_search_id = s.id
       WHERE s.user_id = ? ORDER BY datetime(s.created_at) DESC`,
    )
    .bind(user.id)
    .all<{ id: string; name: string; queryJson: string; createdAt: string; frequency: string; isActive: number }>();
  const en = locale === "en";
  const created = params.created === "1";
  const currentQuery = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (["created", "updated", "error"].includes(key)) continue;
    if (typeof value === "string" && value) currentQuery.set(key, value);
  }
  const error = typeof params.error === "string" ? params.error : "";
  return (
    <>
      <header className="dashboard-header">
        <div><p className="section-kicker">Saved search alerts</p><h1>{en ? "Searches and alerts" : "保存搜索与职位提醒"}</h1></div>
      </header>
      {created && <div className="status-message" role="status">{en ? "Search alert created." : "职位提醒已创建。"}</div>}
      {typeof params.updated === "string" && <div className="status-message" role="status">{en ? "Alert changes saved." : "提醒设置已更新。"}</div>}
      {error && <div className="status-message status-message-error" role="alert">{error}</div>}
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Create an alert" : "创建职位提醒"}</h2></div>
        <form className="pipeline-filters" action="/api/seeker/searches" method="post">
          <input type="hidden" name="operation" value="create" />
          <input type="hidden" name="query" value={currentQuery.toString()} />
          <div className="form-field"><label htmlFor="name">{en ? "Alert name" : "提醒名称"}</label><input id="name" name="name" required /></div>
          <div className="form-field">
            <span className="field-label">{en ? "Saved filters" : "保存的筛选条件"}</span>
            <output>{currentQuery.toString() || (en ? "All open jobs" : "全部有效职位")}</output>
            <small>{en ? "Open a filtered search first to preserve all filters." : "可先在职位搜索页组合筛选，再从结果页保存全部条件。"}</small>
          </div>
          <div className="form-field"><label htmlFor="frequency">{en ? "Frequency" : "频率"}</label><select id="frequency" name="frequency"><option value="daily">{en ? "Daily" : "每日"}</option><option value="weekly">{en ? "Weekly" : "每周"}</option></select></div>
          <SubmitButton pendingLabel={en ? "Saving…" : "保存中…"}>{en ? "Save alert" : "保存提醒"}</SubmitButton>
        </form>
      </section>
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Saved searches" : "已保存搜索"}</h2><span>{searches.results.length}</span></div>
        {searches.results.length ? (
          <ul className="data-list">
            {searches.results.map((search) => {
              const query = safeQuery(search.queryJson);
              const href = `/jobs?${new URLSearchParams(query)}`;
              return (
                <li key={search.id}>
                  <div>
                    <h3>{search.name}</h3>
                    <p>
                      {Object.entries(query).map(([key, value]) => `${key}: ${value}`).join(" · ") || (en ? "All jobs" : "全部职位")}
                      {" · "}
                      {search.frequency === "daily" ? (en ? "Daily" : "每日") : (en ? "Weekly" : "每周")}
                      {" · "}
                      {search.isActive ? (en ? "Active" : "已启用") : (en ? "Paused" : "已暂停")}
                      {" · "}
                      {formatDate(search.createdAt, locale)}
                    </p>
                  </div>
                  <div className="resume-actions">
                    <a className="arrow-link" href={href}>{en ? "Run search" : "运行搜索"} ↗</a>
                    <form action="/api/seeker/searches" method="post">
                      <input type="hidden" name="operation" value="toggle" />
                      <input type="hidden" name="searchId" value={search.id} />
                      <button className="text-button" type="submit">
                        {search.isActive ? (en ? "Pause" : "暂停") : (en ? "Resume" : "启用")}
                      </button>
                    </form>
                    <form action="/api/seeker/searches" method="post" className="inline-action-form">
                      <input type="hidden" name="operation" value="frequency" />
                      <input type="hidden" name="searchId" value={search.id} />
                      <label className="sr-only" htmlFor={`frequency-${search.id}`}>{en ? "Alert frequency" : "提醒频率"}</label>
                      <select id={`frequency-${search.id}`} name="frequency" defaultValue={search.frequency}>
                        <option value="daily">{en ? "Daily" : "每日"}</option>
                        <option value="weekly">{en ? "Weekly" : "每周"}</option>
                      </select>
                      <button className="text-button" type="submit">{en ? "Update" : "更新"}</button>
                    </form>
                    <details className="inline-details danger-details">
                      <summary>{en ? "Delete" : "删除"}</summary>
                      <form action="/api/seeker/searches" method="post">
                        <input type="hidden" name="operation" value="delete" />
                        <input type="hidden" name="searchId" value={search.id} />
                        <label className="checkbox-row">
                          <input type="checkbox" name="confirm" required />
                          <span>{en ? "Delete this search and its alert." : "删除该搜索及其提醒。"}</span>
                        </label>
                        <button className="button button-outline" type="submit">{en ? "Delete" : "删除"}</button>
                      </form>
                    </details>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="empty-state"><h2>{en ? "No saved searches" : "尚未保存搜索"}</h2><p>{en ? "Create an alert from the filters above." : "可使用上方筛选条件创建提醒。"}</p></div>
        )}
      </section>
    </>
  );
}

function safeQuery(value: string): Record<string, string> {
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
  } catch {
    return {};
  }
}
