import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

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
  return (
    <>
      <header className="dashboard-header">
        <div><p className="section-kicker">Saved search alerts</p><h1>{en ? "Searches and alerts" : "保存搜索与职位提醒"}</h1></div>
      </header>
      {created && <div className="status-message">{en ? "Search alert created." : "职位提醒已创建。"}</div>}
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Create an alert" : "创建职位提醒"}</h2></div>
        <form className="pipeline-filters" action="/api/seeker/searches" method="post">
          <div className="form-field"><label htmlFor="name">{en ? "Alert name" : "提醒名称"}</label><input id="name" name="name" required /></div>
          <div className="form-field"><label htmlFor="query">{en ? "Keywords" : "关键词"}</label><input id="query" name="query" defaultValue={typeof params.q === "string" ? params.q : ""} /></div>
          <div className="form-field"><label htmlFor="frequency">{en ? "Frequency" : "频率"}</label><select id="frequency" name="frequency"><option value="daily">{en ? "Daily" : "每日"}</option><option value="weekly">{en ? "Weekly" : "每周"}</option></select></div>
          <button className="button button-dark" type="submit">{en ? "Save alert" : "保存提醒"}</button>
        </form>
      </section>
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><h2>{en ? "Saved searches" : "已保存搜索"}</h2><span>{searches.results.length}</span></div>
        <ul className="data-list">
          {searches.results.map((search) => {
            const query = JSON.parse(search.queryJson) as { q?: string };
            return <li key={search.id}><div><h3>{search.name}</h3><p>{query.q || (en ? "All jobs" : "全部职位")} · {search.frequency} · {formatDate(search.createdAt, locale)}</p></div><a className="arrow-link" href={`/jobs?q=${encodeURIComponent(query.q ?? "")}`}>{en ? "Run search" : "运行搜索"} ↗</a></li>;
          })}
        </ul>
      </section>
    </>
  );
}
