import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { getDictionary } from "@/lib/i18n";
import { canShowLocalEmailAction } from "@/lib/email";

export const metadata: Metadata = { title: "验证邮箱", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CheckEmailPage({ searchParams }: Props) {
  const params = await searchParams;
  const action =
    typeof params.action === "string" && canShowLocalEmailAction()
      ? params.action
      : "";
  const email = typeof params.email === "string" ? params.email : "";
  const { locale } = await getDictionary();
  const en = locale === "en";
  return (
    <AuthShell
      eyebrow="Verify email / 验证邮箱"
      title={en ? "One more step." : "只差最后一步。"}
      intro={
        en
          ? `We sent a verification link${email ? ` to ${email}` : ""}. It expires in 24 hours.`
          : `验证链接已发送${email ? `至 ${email}` : ""}，24 小时内有效。`
      }
      aside={
        <>
          <span className="index-number">01</span>
          <h2>{en ? "Verification protects both sides." : "验证邮箱，保护求职与招聘双方。"}</h2>
          <p>{en ? "Check spam if the message does not arrive." : "若未收到，请检查垃圾邮件文件夹。"}</p>
        </>
      }
    >
      <div className="status-message">
        <p>
          {en
            ? "After verification you can sign in and continue setting up your profile."
            : "完成验证后，即可登录并继续建立档案。"}
        </p>
        {action && (
          <p>
            <a href={action}>
              {en ? "Open local development verification link" : "打开本地开发验证链接"}
            </a>
          </p>
        )}
      </div>
      <p className="auth-switch">
        <Link href="/auth/sign-in">{en ? "Go to sign in" : "前往登录"}</Link>
      </p>
    </AuthShell>
  );
}
