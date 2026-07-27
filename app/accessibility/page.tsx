import type { Metadata } from "next";
import { POLICY_DRAFT_NOTICE } from "@/content/policies";
import { getDictionary } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "无障碍声明",
  description: "艺途的 WCAG 2.2 AA 无障碍目标、已实现能力、反馈与改进流程。",
  alternates: { canonical: "/accessibility" },
};

export default async function AccessibilityPage() {
  const { locale } = await getDictionary();
  const sections =
    locale === "en"
      ? [
          ["Our commitment", "CulturePath aims to meet WCAG 2.2 Level AA across public browsing, account, application, recruiting and moderation workflows."],
          ["What is built in", "The service supports keyboard operation, visible focus, semantic landmarks and headings, labelled forms and errors, text status updates, 200% zoom, reduced motion, non-color status cues and touch targets designed for mobile use."],
          ["Recruitment adjustments", "Every job can describe available adjustments. Candidates may request an alternative application or interview format without disclosing unrelated medical information."],
          ["Known limits", "Third-party external application sites are outside our direct control. Uploaded user documents may not always be fully accessible; the platform asks employers to provide an alternative format on request."],
          ["Feedback", "Send the page, task, assistive technology and issue description to accessibility@culturepath.example. We aim to acknowledge feedback within two business days during beta."],
        ]
      : [
          ["我们的承诺", "艺途以 WCAG 2.2 AA 为公开浏览、账户、申请、招聘与审核工作流的目标标准。"],
          ["已内置的能力", "平台支持键盘操作、清晰焦点、语义化 landmark 与标题、正确关联的表单标签和错误、可朗读状态、200% 缩放、减少动效、非颜色状态提示，以及适合移动触控的目标尺寸。"],
          ["招聘便利安排", "每个职位都可以说明可提供的便利。求职者可以请求替代申请或面试形式，无需披露与岗位无关的医疗信息。"],
          ["已知限制", "第三方外部申请网站不在平台直接控制范围内。用户上传的文档不一定完全无障碍；平台要求招聘方在收到请求时提供替代格式。"],
          ["反馈", "请把页面、任务、辅助技术和问题说明发送至 accessibility@culturepath.example。Beta 期间我们目标在两个工作日内确认收到。"],
        ];
  return (
    <main id="main-content" className="page-shell prose-page">
      <article className="container single-prose">
        <header className="prose-header">
          <p className="section-kicker">Accessibility / 无障碍</p>
          <h1>{locale === "en" ? "Accessibility statement" : "无障碍声明"}</h1>
          <p className="prose-summary">
            {locale === "en"
              ? "Access is a product requirement, not a decorative claim."
              : "无障碍是产品要求，不是一句装饰性的承诺。"}
          </p>
        </header>
        <div className="draft-notice" role="note">
          <p>{locale === "en" ? POLICY_DRAFT_NOTICE.en : POLICY_DRAFT_NOTICE.zh}</p>
        </div>
        {sections.map(([title, body], index) => (
          <section key={title}>
            <p className="section-kicker">{String(index + 1).padStart(2, "0")}</p>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
      </article>
    </main>
  );
}
