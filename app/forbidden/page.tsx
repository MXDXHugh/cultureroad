import Link from "next/link";
import { getDictionary } from "@/lib/i18n";

export default async function ForbiddenPage() {
  const { locale } = await getDictionary();
  return (
    <main id="main-content" className="page-shell">
      <div className="container empty-state">
        <p className="section-kicker">403</p>
        <h1>{locale === "en" ? "You do not have access to this area." : "你没有访问此区域的权限。"}</h1>
        <p>
          {locale === "en"
            ? "Access is checked on the server, not only hidden in the interface."
            : "访问权限由服务端验证，不只是通过界面隐藏。"}
        </p>
        <Link className="button button-dark" href="/dashboard">
          {locale === "en" ? "Back to dashboard" : "返回工作台"}
        </Link>
      </div>
    </main>
  );
}
