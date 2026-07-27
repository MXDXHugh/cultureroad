import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { getDictionary } from "@/lib/i18n";
import { canShowLocalEmailAction } from "@/lib/email";

export const metadata: Metadata = { title: "重置密码", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ForgotPasswordPage({ searchParams }: Props) {
  const params = await searchParams;
  const sent = params.sent === "1";
  const error = typeof params.error === "string" ? params.error : "";
  const developmentAction =
    typeof params.action === "string" && canShowLocalEmailAction()
      ? params.action
      : "";
  const { locale } = await getDictionary();
  const en = locale === "en";

  return (
    <AuthShell
      eyebrow="Account recovery"
      title={en ? "Reset your password safely." : "安全重置密码。"}
      intro={
        en
          ? "If an active account matches the address, we will send a time-limited reset link."
          : "如果该邮箱对应有效账户，我们会发送一条短时有效的重置链接。"
      }
      aside={
        <>
          <span className="index-number">30 min</span>
          <h2>{en ? "The reset link expires quickly." : "重置链接将在 30 分钟后失效。"}</h2>
          <p>{en ? "Using it invalidates other reset links." : "使用后，其他重置链接会立即失效。"}</p>
        </>
      }
    >
      {error && <div className="status-message status-message-error">{error}</div>}
      {sent ? (
        <div className="status-message" role="status">
          <strong>{en ? "Check your email" : "请检查邮箱"}</strong>
          <p>
            {en
              ? "For privacy, we show this confirmation whether or not the address exists."
              : "为保护隐私，无论该邮箱是否存在，页面都会显示同样的确认信息。"}
          </p>
          {developmentAction && (
            <p>
              <a href={developmentAction}>
                {en ? "Open local development reset link" : "打开本地开发重置链接"}
              </a>
            </p>
          )}
        </div>
      ) : (
        <form className="auth-form" action="/api/auth/forgot-password" method="post">
          <div className="form-field">
            <label htmlFor="email">{en ? "Email" : "邮箱"}</label>
            <input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <button className="button button-accent auth-submit" type="submit">
            {en ? "Send reset link" : "发送重置链接"}
          </button>
        </form>
      )}
      <p className="auth-switch">
        <Link href="/auth/sign-in">← {en ? "Back to sign in" : "返回登录"}</Link>
      </p>
    </AuthShell>
  );
}
