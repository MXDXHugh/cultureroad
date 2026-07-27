import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { getDictionary } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "登录",
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SignInPage({ searchParams }: Props) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : "";
  const returnTo = typeof params.returnTo === "string" ? params.returnTo : "/dashboard";
  const { locale } = await getDictionary();
  const en = locale === "en";

  return (
    <AuthShell
      eyebrow="Welcome back / 欢迎回来"
      title={en ? "Continue your work." : "继续你的职业工作。"}
      intro={
        en
          ? "Sign in to manage applications, organizations and reviewed job listings."
          : "登录后管理申请、组织与经过审核的职位。"
      }
      aside={
        <>
          <span className="index-number">Secure access</span>
          <h2>{en ? "Access follows your role." : "权限跟随你的角色与组织。"}</h2>
          <p>
            {en
              ? "Recruiters only see applications to their own organizations. Administrators are provisioned outside public registration."
              : "招聘方只能查看投递到其所属组织的申请；管理员无法通过公开注册获得。"}
          </p>
        </>
      }
    >
      {error && (
        <div className="status-message status-message-error" role="alert">
          {error}
        </div>
      )}
      <form className="auth-form" action="/api/auth/sign-in" method="post">
        <input type="hidden" name="returnTo" value={returnTo} />
        <div className="form-field">
          <label htmlFor="email">{en ? "Email" : "邮箱"}</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="form-field">
          <label htmlFor="password">{en ? "Password" : "密码"}</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        <div className="auth-form-row">
          <label className="checkbox-row">
            <input type="checkbox" name="remember" defaultChecked />
            <span>{en ? "Keep me signed in" : "保持登录"}</span>
          </label>
          <Link href="/auth/forgot-password">{en ? "Forgot password?" : "忘记密码？"}</Link>
        </div>
        <button className="button button-accent auth-submit" type="submit">
          {en ? "Sign in" : "登录"}
        </button>
      </form>
      <p className="auth-switch">
        {en ? "New to CulturePath? " : "还没有账户？"}
        <Link href="/auth/register">{en ? "Create one" : "立即注册"}</Link>
      </p>
    </AuthShell>
  );
}
