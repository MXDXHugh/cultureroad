import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BotChallenge } from "@/components/BotChallenge";
import { getDictionary } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "注册",
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RegisterPage({ searchParams }: Props) {
  const params = await searchParams;
  const role = params.role === "recruiter" ? "recruiter" : "seeker";
  const error = typeof params.error === "string" ? params.error : "";
  const { locale } = await getDictionary();
  const en = locale === "en";
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  return (
    <AuthShell
      eyebrow="Create account / 注册"
      title={en ? "Start with a protected profile." : "从一份受到保护的档案开始。"}
      intro={
        en
          ? "Email registration remains independent of any single third-party identity provider."
          : "核心登录不依赖单一第三方身份提供商；邮箱验证完成后即可使用。"
      }
      aside={
        <>
          <span className="index-number">Privacy by default</span>
          <h2>{en ? "Your information is not public by default." : "你的信息默认不会公开。"}</h2>
          <p>
            {en
              ? "Seeker profiles start as application-only. Recruiter accounts must verify an organization before publishing."
              : "求职者档案默认仅在申请时可见；招聘方必须先验证组织，才能公开职位。"}
          </p>
        </>
      }
    >
      {error && (
        <div className="status-message status-message-error" role="alert">
          {error}
        </div>
      )}
      <form className="auth-form" action="/api/auth/register" method="post">
        <fieldset className="role-choice">
          <legend>{en ? "I am joining as" : "注册身份"}</legend>
          <label>
            <input type="radio" name="role" value="seeker" defaultChecked={role === "seeker"} />
            <span>
              <strong>{en ? "Jobseeker" : "求职者"}</strong>
              <small>{en ? "Profile, resumes, saves and applications" : "档案、简历、收藏与申请"}</small>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="role"
              value="recruiter"
              defaultChecked={role === "recruiter"}
            />
            <span>
              <strong>{en ? "Recruiter" : "招聘方"}</strong>
              <small>{en ? "Organization verification and hiring" : "组织验证与招聘管理"}</small>
            </span>
          </label>
        </fieldset>
        <div className="form-field">
          <label htmlFor="displayName">{en ? "Name" : "姓名"}</label>
          <input id="displayName" name="displayName" autoComplete="name" required />
        </div>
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
            minLength={12}
            autoComplete="new-password"
            aria-describedby="password-help"
            required
          />
          <small id="password-help">
            {en
              ? "At least 12 characters with uppercase, lowercase and a number."
              : "至少 12 个字符，包含大写、小写字母与数字。"}
          </small>
        </div>
        <label className="checkbox-row terms-check">
          <input type="checkbox" name="terms" required />
          <span>
            {en ? "I agree to the " : "我已阅读并同意"}
            <Link href="/policies/terms">{en ? "terms" : "服务条款"}</Link>
            {en ? " and " : "与"}
            <Link href="/policies/privacy">{en ? "privacy policy" : "隐私政策"}</Link>.
          </span>
        </label>
        {turnstileSiteKey && <BotChallenge siteKey={turnstileSiteKey} locale={locale} />}
        <button className="button button-accent auth-submit" type="submit">
          {en ? "Create account" : "创建账户"}
        </button>
      </form>
      <p className="auth-switch">
        {en ? "Already registered? " : "已有账户？"}
        <Link href="/auth/sign-in">{en ? "Sign in" : "登录"}</Link>
      </p>
    </AuthShell>
  );
}
