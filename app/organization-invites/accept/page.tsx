import Link from "next/link";
import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { sha256 } from "@/lib/security";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AcceptOrganizationInvitePage({ searchParams }: Props) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const user = await requireUser(
    `/organization-invites/accept?token=${encodeURIComponent(token)}`,
    ["recruiter"],
  );
  const db = await ensureDatabase();
  const invite = token
    ? await db
        .prepare(
          `SELECT i.id, i.email, i.role, i.expires_at AS expiresAt,
           i.accepted_at AS acceptedAt, o.name AS organizationName
           FROM organization_invites i JOIN organizations o ON o.id = i.organization_id
           WHERE i.token_hash = ? AND datetime(i.expires_at) > datetime('now') LIMIT 1`,
        )
        .bind(await sha256(token))
        .first<{
          id: string;
          email: string;
          role: string;
          expiresAt: string;
          acceptedAt: string | null;
          organizationName: string;
        }>()
    : null;
  const valid =
    invite &&
    !invite.acceptedAt &&
    invite.email.toLowerCase() === user.email.toLowerCase();

  return (
    <main id="main-content" className="page-shell auth-shell">
      <div className="container auth-container">
        <p className="section-kicker">Organization invitation</p>
        <h1>{valid ? `加入 ${invite.organizationName}` : "邀请不可用"}</h1>
        {valid ? (
          <>
            <p>该邀请将授予你的招聘账户 <strong>{invite.role}</strong> 角色。接受后仍由服务端按该角色控制权限。</p>
            <form action="/api/organization-invites/accept" method="post">
              <input type="hidden" name="token" value={token} />
              <button className="button button-accent" type="submit">接受邀请</button>
            </form>
          </>
        ) : (
          <>
            <p>邀请可能已过期、已使用，或邀请邮箱与你当前登录邮箱不一致。</p>
            <Link className="button button-dark" href="/dashboard/recruiter/team">返回招聘团队</Link>
          </>
        )}
      </div>
    </main>
  );
}
