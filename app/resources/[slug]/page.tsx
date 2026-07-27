import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getResourceBySlug } from "@/db/repository";
import { getPublicSiteUrl } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const resource = await getResourceBySlug(slug);
  if (!resource) return { title: "文章未找到", robots: { index: false } };
  return {
    title: resource.titleZh,
    description: resource.excerptZh,
    alternates: { canonical: `/resources/${resource.slug}` },
    openGraph: {
      type: "article",
      title: resource.titleZh,
      description: resource.excerptZh,
      publishedTime: resource.publishedAt,
      url: `/resources/${resource.slug}`,
    },
  };
}

export default async function ResourceArticlePage({ params }: Props) {
  const { slug } = await params;
  const [resource, { locale, dictionary }] = await Promise.all([
    getResourceBySlug(slug),
    getDictionary(),
  ]);
  if (!resource) notFound();
  const title = locale === "en" ? resource.titleEn : resource.titleZh;
  const body = locale === "en" ? resource.bodyEn : resource.bodyZh;
  const siteUrl = getPublicSiteUrl();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    datePublished: resource.publishedAt,
    author: { "@type": "Organization", name: resource.authorName },
    publisher: { "@type": "Organization", name: "CulturePath / 艺途" },
    mainEntityOfPage: `${siteUrl}/resources/${resource.slug}`,
  };
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "CulturePath", item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: dictionary.nav.resources,
        item: `${siteUrl}/resources`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: title,
        item: `${siteUrl}/resources/${resource.slug}`,
      },
    ],
  };

  return (
    <main id="main-content" className="page-shell prose-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c"),
        }}
      />
      <article className="container single-prose resource-article">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">{dictionary.brand}</Link>
          <span>/</span>
          <Link href="/resources">{dictionary.nav.resources}</Link>
          <span>/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <header className="prose-header">
          <p className="section-kicker">Career resource / 职业资源</p>
          <h1>{title}</h1>
          <p className="prose-summary">
            {locale === "en" ? resource.excerptEn : resource.excerptZh}
          </p>
          <p className="policy-date">
            {resource.authorName} · {formatDate(resource.publishedAt, locale)}
          </p>
        </header>
        <div className="article-body">
          {body.split(/(?<=[。.!?])\s*/).filter(Boolean).map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <aside className="draft-notice">
          <strong>{locale === "en" ? "Scope" : "内容范围"}</strong>
          <p>
            {locale === "en"
              ? "This article provides general career information and is not legal, tax or financial advice."
              : "本文提供通用职业信息，不构成法律、税务或财务建议。"}
          </p>
        </aside>
      </article>
    </main>
  );
}
