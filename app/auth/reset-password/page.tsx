import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { getDictionary } from "@/lib/i18n";

export const metadata: Metadata = { title: "设置新密码", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const error = typeof params.error === "string" ? params.error : "";
  const { locale } = await getDictionary();
  const en = locale === "en";

  return (
    <AuthShell
      eyebrow="Set new password"
      title={en ? "Choose a new password." : "设置一个新密码。"}
      intro={
        en
          ? "Use a unique password you do not reuse on another service."
          : "请使用没有在其他服务重复使用的独立密码。"
      }
      aside={
        <>
          <span className="index-number">Security</span>
          <h2>{en ? "Existing sessions will be revoked." : "现有登录会话将被撤销。"}</h2>
          <p>{en ? "Sign in again after resetting." : "重置完成后请重新登录。"}</p>
        </>
      }
    >
      {error && <div className="status-message status-message-error">{error}</div>}
      <form className="auth-form" action="/api/auth/reset-password" method="post">
        <input type="hidden" name="token" value={token} />
        <div className="form-field">
          <label htmlFor="password">{en ? "New password" : "新密码"}</label>
          <input
            id="password"
            name="password"
            type="password"
            minLength={12}
            autoComplete="new-password"
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="confirmPassword">{en ? "Confirm password" : "确认密码"}</label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            minLength={12}
            autoComplete="new-password"
            required
          />
        </div>
        <button className="button button-accent auth-submit" type="submit">
          {en ? "Update password" : "更新密码"}
        </button>
      </form>
    </AuthShell>
  );
}
