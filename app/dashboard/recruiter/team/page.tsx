import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

export default async function TeamPage() {
  const [user, { locale }] = await Promise.all([requireUser("/dashboard/recruiter/team", ["recruiter"]), getDictionary()]);
  const db = await ensureDatabase();
  const organizations = await db.prepare(
    `SELECT o.id, o.name, m.role FROM organization_members m JOIN organizations o ON o.id = m.organization_id
     WHERE m.user_id = ? AND m.accepted_at IS NOT NULL ORDER BY o.name`,
  ).bind(user.id).all<{ id: string; name: string; role: string }>();
  const en = locale === "en";
  const first = organizations.results[0];
  const members = first ? await db.prepare(
    `SELECT m.id, m.role, m.accepted_at AS acceptedAt, p.display_name AS displayName, u.email
     FROM organization_members m JOIN users u ON u.id = m.user_id LEFT JOIN user_profiles p ON p.user_id = u.id
     WHERE m.organization_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 ELSE 1 END, p.display_name`,
  ).bind(first.id).all<{ id: string; role: string; acceptedAt: string; displayName: string; email: string }>() : { results: [] };
  return (
    <>
      <header className="dashboard-header"><div><p className="section-kicker">Team permissions</p><h1>{en ? "Hiring team" : "招聘团队成员"}</h1></div></header>
      {!first ? <div className="empty-state"><h2>{en ? "No organization yet" : "尚未加入组织"}</h2></div> : <>
        <section className="dashboard-panel"><div className="dashboard-panel-heading"><h2>{first.name}</h2><span>{members.results.length}</span></div><ul className="data-list">{members.results.map((member) => <li key={member.id}><div><h3>{member.displayName}</h3><p>{member.email}</p></div><span className="status-label status-active">{member.role}</span></li>)}</ul></section>
        {first.role === "owner" && <section className="dashboard-panel"><div className="dashboard-panel-heading"><h2>{en ? "Invite a team member" : "邀请团队成员"}</h2></div><form className="pipeline-filters" action={`/api/organizations/${first.id}/invites`} method="post"><div className="form-field"><label htmlFor="inviteEmail">{en ? "Email" : "邮箱"}</label><input id="inviteEmail" name="email" type="email" required /></div><div className="form-field"><label htmlFor="inviteRole">{en ? "Role" : "角色"}</label><select id="inviteRole" name="role"><option value="admin">Admin</option><option value="recruiter">Recruiter</option><option value="viewer">Viewer</option></select></div><button className="button button-dark" type="submit">{en ? "Send invite" : "发送邀请"}</button></form></section>}
      </>}
    </>
  );
}
