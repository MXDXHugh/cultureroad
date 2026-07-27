import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n";

export const metadata: Metadata = { title: "举报内容", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ReportPage({ searchParams }: Props) {
  const params = await searchParams;
  const type = ["job", "organization", "user"].includes(String(params.type)) ? String(params.type) : "job";
  const id = typeof params.id === "string" ? params.id : "";
  const submitted = params.submitted === "1";
  const error = typeof params.error === "string" ? params.error : "";
  const { locale } = await getDictionary();
  const en = locale === "en";
  return (
    <main id="main-content" className="page-shell">
      <div className="container report-layout">
        <header>
          <p className="section-kicker">Report / 举报</p>
          <h1>{en ? "Tell us what is unsafe or inaccurate." : "告诉我们哪里不安全或不真实。"}</h1>
          <p>
            {en
              ? "Reports are reviewed by administrators. Automated signals may assist triage but never issue an unappealable final decision."
              : "举报由管理员处理。自动风险提示可以辅助分级，但不会作出不可申诉的最终决定。"}
          </p>
        </header>
        <section>
          {submitted ? (
            <div className="status-message">
              <h2>{en ? "Report received" : "举报已收到"}</h2>
              <p>{en ? "A moderation case has been created." : "系统已创建审核案件。"}</p>
              <Link href="/jobs">{en ? "Return to jobs" : "返回职位"}</Link>
            </div>
          ) : (
            <form action="/api/reports" method="post">
              <input type="hidden" name="targetType" value={type} />
              <input type="hidden" name="targetId" value={id} />
              {error && <div className="status-message status-message-error">{error}</div>}
              <div className="form-field">
                <label htmlFor="reasonCode">{en ? "Reason" : "举报原因"}</label>
                <select id="reasonCode" name="reasonCode" required>
                  <option value="fake_job">{en ? "Fake or misleading listing" : "虚假或误导职位"}</option>
                  <option value="candidate_payment">{en ? "Candidate payment request" : "要求求职者付款"}</option>
                  <option value="discrimination">{en ? "Discrimination or exclusion" : "歧视或排他要求"}</option>
                  <option value="impersonation">{en ? "Organization impersonation" : "冒充组织"}</option>
                  <option value="privacy">{en ? "Privacy concern" : "隐私问题"}</option>
                  <option value="suspicious_link">{en ? "Suspicious link" : "可疑链接"}</option>
                  <option value="other">{en ? "Other safety issue" : "其他安全问题"}</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="details">{en ? "Specific details" : "具体说明"}</label>
                <textarea id="details" name="details" minLength={20} maxLength={5000} required />
                <small>{en ? "Do not include unrelated third-party sensitive data." : "请勿提交与案件无关的第三方敏感资料。"}</small>
              </div>
              <button className="button button-accent" type="submit">{en ? "Submit report" : "提交举报"}</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
