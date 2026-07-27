import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function TeamPage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/recruiter/team", ["recruiter"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const organizations = await db
    .prepare(
      `SELECT o.id, o.name, m.role FROM organization_members m
       JOIN organizations o ON o.id = m.organization_id
       WHERE m.user_id = ? AND m.accepted_at IS NOT NULL AND o.deleted_at IS NULL
       ORDER BY o.name`,
    )
    .bind(user.id)
    .all<{ id: string; name: string; role: "owner" | "admin" | "recruiter" | "viewer" }>();
  const selectedId =
    typeof params.organization === "string" &&
    organizations.results.some((item) => item.id === params.organization)
      ? params.organization
      : organizations.results[0]?.id;
  const selected = organizations.results.find((item) => item.id === selectedId);
  const members = selected
    ? await db
        .prepare(
          `SELECT m.id, m.user_id AS userId, m.role, m.accepted_at AS acceptedAt,
           p.display_name AS displayName, u.email
           FROM organization_members m JOIN users u ON u.id = m.user_id
           LEFT JOIN user_profiles p ON p.user_id = u.id
           WHERE m.organization_id = ? AND m.accepted_at IS NOT NULL
           ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1
             WHEN 'recruiter' THEN 2 ELSE 3 END, p.display_name`,
        )
        .bind(selected.id)
        .all<{
          id: string;
          userId: string;
          role: string;
          acceptedAt: string;
          displayName: string;
          email: string;
        }>()
    : { results: [] };
  const joinRequests =
    selected?.role === "owner"
      ? await db
          .prepare(
            `SELECT r.id, r.requested_role AS requestedRole, r.message,
             r.created_at AS createdAt, u.email, p.display_name AS displayName
             FROM organization_join_requests r JOIN users u ON u.id = r.requester_user_id
             LEFT JOIN user_profiles p ON p.user_id = u.id
             WHERE r.organization_id = ? AND r.status = 'pending'
             ORDER BY datetime(r.created_at) ASC`,
          )
          .bind(selected.id)
          .all<{
            id: string;
            requestedRole: string;
            message: string;
            createdAt: string;
            email: string;
            displayName: string;
          }>()
      : { results: [] };
  const en = locale === "en";
  const error = typeof params.error === "string" ? params.error : "";
  const localInvite =
    typeof params.inviteAction === "string" ? params.inviteAction : "";

  return (
    <>
      <header className="dashboard-header">
        <div><p className="section-kicker">Team permissions</p><h1>{en ? "Hiring team" : "招聘团队成员"}</h1></div>
        <Link className="button button-outline" href="/dashboard/recruiter/organization">
          {en ? "Organizations" : "组织管理"}
        </Link>
      </header>
      {error && <div className="status-message status-message-error" role="alert">{error}</div>}
      {params.accepted === "1" && <div className="status-message" role="status">{en ? "Invitation accepted." : "邀请已接受。"}</div>}
      {params.invited === "1" && <div className="status-message" role="status">{en ? "Invitation sent." : "邀请已发送。"}</div>}
      {params.memberUpdated && <div className="status-message" role="status">{en ? "Membership updated." : "成员权限已更新。"}</div>}
      {localInvite && (
        <div className="status-message">
          {en ? "Local email action:" : "本地邮件操作："} <a href={localInvite}>{en ? "open invitation" : "打开邀请链接"}</a>
        </div>
      )}
      {!selected ? (
        <div className="empty-state">
          <h2>{en ? "No organization yet" : "尚未加入组织"}</h2>
          <Link className="button button-dark" href="/dashboard/recruiter/organization">
            {en ? "Create or request access" : "创建组织或申请加入"}
          </Link>
        </div>
      ) : (
        <>
          <nav className="status-tabs" aria-label={en ? "Choose organization" : "选择组织"}>
            {organizations.results.map((organization) => (
              <Link
                key={organization.id}
                href={`/dashboard/recruiter/team?organization=${organization.id}`}
                aria-current={organization.id === selected.id ? "page" : undefined}
              >
                {organization.name} · {organization.role}
              </Link>
            ))}
          </nav>
          <section className="dashboard-panel">
            <div className="dashboard-panel-heading"><h2>{selected.name}</h2><span>{members.results.length}</span></div>
            <ul className="data-list">
              {members.results.map((member) => (
                <li key={member.id}>
                  <div><h3>{member.displayName}</h3><p>{member.email}</p></div>
                  <div className="resume-actions">
                    <span className="status-label status-active">{member.role}</span>
                    {selected.role === "owner" && member.role !== "owner" && (
                      <>
                        <form action={`/api/organizations/${selected.id}/members/${member.id}`} method="post" className="inline-action-form">
                          <input type="hidden" name="operation" value="role" />
                          <label className="sr-only" htmlFor={`role-${member.id}`}>{en ? "Member role" : "成员角色"}</label>
                          <select id={`role-${member.id}`} name="role" defaultValue={member.role}>
                            <option value="admin">Admin</option>
                            <option value="recruiter">Recruiter</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <label className="sr-only" htmlFor={`role-reason-${member.id}`}>{en ? "Reason" : "变更理由"}</label>
                          <input id={`role-reason-${member.id}`} name="reason" placeholder={en ? "Reason" : "变更理由"} minLength={5} required />
                          <button className="text-button" type="submit">{en ? "Update role" : "更新角色"}</button>
                        </form>
                        <details className="inline-details">
                          <summary>{en ? "Transfer ownership" : "转移所有权"}</summary>
                          <form action={`/api/organizations/${selected.id}/members/${member.id}`} method="post">
                            <input type="hidden" name="operation" value="transfer" />
                            <div className="form-field"><label htmlFor={`transfer-reason-${member.id}`}>{en ? "Required reason" : "转移理由"}</label><input id={`transfer-reason-${member.id}`} name="reason" minLength={5} required /></div>
                            <label className="checkbox-row"><input type="checkbox" name="confirm" required /><span>{en ? "I understand I will become Admin." : "我确认转移后自己的角色将变为 Admin。"}</span></label>
                            <button className="button button-outline" type="submit">{en ? "Transfer ownership" : "转移所有权"}</button>
                          </form>
                        </details>
                        <details className="inline-details danger-details">
                          <summary>{en ? "Remove member" : "移除成员"}</summary>
                          <form action={`/api/organizations/${selected.id}/members/${member.id}`} method="post">
                            <input type="hidden" name="operation" value="remove" />
                            <div className="form-field"><label htmlFor={`remove-reason-${member.id}`}>{en ? "Required reason" : "移除理由"}</label><input id={`remove-reason-${member.id}`} name="reason" minLength={5} required /></div>
                            <label className="checkbox-row"><input type="checkbox" name="confirm" required /><span>{en ? "Confirm removal." : "确认移除该成员。"}</span></label>
                            <button className="button button-outline" type="submit">{en ? "Remove member" : "移除成员"}</button>
                          </form>
                        </details>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          {selected.role === "owner" && (
            <>
              <section className="dashboard-panel">
                <div className="dashboard-panel-heading"><h2>{en ? "Join requests" : "加入组织申请"}</h2><span>{joinRequests.results.length}</span></div>
                {joinRequests.results.length ? (
                  <ul className="data-list">
                    {joinRequests.results.map((joinRequest) => (
                      <li key={joinRequest.id}>
                        <div><h3>{joinRequest.displayName}</h3><p>{joinRequest.email} · {joinRequest.requestedRole}</p><p>{joinRequest.message}</p></div>
                        <form action={`/api/organizations/${selected.id}/join-requests/${joinRequest.id}/review`} method="post">
                          <div className="form-field"><label htmlFor={`join-reason-${joinRequest.id}`}>{en ? "Decision reason" : "处理理由"}</label><input id={`join-reason-${joinRequest.id}`} name="reason" minLength={5} required /></div>
                          <div className="review-actions">
                            <button className="button button-outline" name="action" value="reject" type="submit">{en ? "Reject" : "拒绝"}</button>
                            <button className="button button-accent" name="action" value="approve" type="submit">{en ? "Approve" : "批准"}</button>
                          </div>
                        </form>
                      </li>
                    ))}
                  </ul>
                ) : <p className="panel-copy">{en ? "No pending requests." : "暂无待处理申请。"}</p>}
              </section>
              <section className="dashboard-panel">
                <div className="dashboard-panel-heading"><h2>{en ? "Invite a team member" : "邀请团队成员"}</h2></div>
                <form className="pipeline-filters" action={`/api/organizations/${selected.id}/invites`} method="post">
                  <div className="form-field"><label htmlFor="inviteEmail">{en ? "Email" : "邮箱"}</label><input id="inviteEmail" name="email" type="email" required /></div>
                  <div className="form-field"><label htmlFor="inviteRole">{en ? "Role" : "角色"}</label><select id="inviteRole" name="role"><option value="admin">Admin</option><option value="recruiter">Recruiter</option><option value="viewer">Viewer</option></select></div>
                  <SubmitButton pendingLabel={en ? "Sending…" : "发送中…"}>{en ? "Send invite" : "发送邀请"}</SubmitButton>
                </form>
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
