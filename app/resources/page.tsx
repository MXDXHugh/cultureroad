import type { Metadata } from "next";
import Link from "next/link";
import { listResources } from "@/db/repository";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "职业资源",
  description: "面向艺术文化行业求职者和招聘组织的实用职业资源。",
  alternates: { canonical: "/resources" },
};

export default async function ResourcesPage() {
  const [{ locale }, resources] = await Promise.all([getDictionary(), listResources()]);
  return (
    <main id="main-content" className="page-shell">
      <div className="container">
        <header className="page-header">
          <div>
            <p className="section-kicker">Resources / 资源</p>
            <h1>{locale === "en" ? "Practical guidance for cultural work" : "面向文化工作的实用指南"}</h1>
          </div>
          <p className="page-header-copy">
            {locale === "en"
              ? "Grounded notes for navigating offers, applications, access, contracts and team practice."
              : "围绕录用条件、申请、无障碍、合同与团队实践，提供可以真正拿来使用的内容。"}
          </p>
        </header>
        <div className="resource-list">
          {resources.map((resource, index) => (
            <article key={resource.id}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <p className="section-kicker">Guide / 指南</p>
                <h2>
                  <Link href={`/resources/${resource.slug}`}>
                    {locale === "en" ? resource.titleEn : resource.titleZh}
                  </Link>
                </h2>
                <p>{locale === "en" ? resource.excerptEn : resource.excerptZh}</p>
                <small>
                  {resource.authorName} · {formatDate(resource.publishedAt, locale)}
                </small>
              </div>
              <Link className="arrow-link" href={`/resources/${resource.slug}`}>
                {locale === "en" ? "Read" : "阅读"} <span aria-hidden="true">↗</span>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
