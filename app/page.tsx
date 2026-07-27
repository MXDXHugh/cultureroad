import Link from "next/link";
import { JobCard } from "@/components/JobCard";
import { SearchBar } from "@/components/SearchBar";
import { ORGANIZATION_DISCIPLINES } from "@/domain/catalog";
import { getHomeData } from "@/db/repository";
import { DEMO_RESOURCE } from "@/db/demo";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ locale, dictionary }, home] = await Promise.all([getDictionary(), getHomeData()]);
  const popular = ORGANIZATION_DISCIPLINES.slice(0, 8);

  return (
    <main id="main-content">
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="section-kicker">{dictionary.home.eyebrow}</p>
            <h1>{dictionary.home.title}</h1>
            <p className="hero-value">{dictionary.home.value}</p>
          </div>
          <aside className="hero-note" aria-label={locale === "en" ? "Platform standard" : "平台标准"}>
            <span className="index-number">01</span>
            <p>
              {locale === "en"
                ? "Transparent pay. Human review. Accessible applications."
                : "薪酬透明 · 人工审核 · 可访问的申请流程"}
            </p>
          </aside>
        </div>
        <div className="container hero-search">
          <h2>{dictionary.home.searchTitle}</h2>
          <SearchBar dictionary={dictionary} locale={locale} />
        </div>
      </section>

      <section className="section section-jobs">
        <div className="container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Open roles / 公开职位</p>
              <h2>{dictionary.home.latest}</h2>
              <p>{dictionary.home.latestIntro}</p>
            </div>
            <Link className="arrow-link" href="/jobs">
              {locale === "en" ? "Browse all jobs" : "浏览全部职位"} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="job-list">
            {home.jobs.map((job) => (
              <JobCard key={job.id} job={job} dictionary={dictionary} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      <section className="section discipline-section">
        <div className="container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Fields / 领域</p>
              <h2>{dictionary.home.disciplines}</h2>
            </div>
            <p className="section-aside">
              {locale === "en"
                ? "A museum accountant and a tech-company visual designer both belong here—for different reasons."
                : "“博物馆会计”和“科技公司视觉设计师”都可以在这里被准确表达。"}
            </p>
          </div>
          <ol className="discipline-grid">
            {popular.map((item, index) => (
              <li key={item.id}>
                <Link href={`/jobs?discipline=${item.slug}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{locale === "en" ? item.en : item.zh}</strong>
                  <span aria-hidden="true">↗</span>
                </Link>
              </li>
            ))}
          </ol>
          <Link className="button button-outline" href="/jobs">
            {locale === "en" ? "See all fields" : "查看全部领域"}
          </Link>
        </div>
      </section>

      <section className="section verified-section">
        <div className="container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Organizations / 机构</p>
              <h2>{dictionary.home.verified}</h2>
            </div>
            <p className="section-aside">
              {locale === "en"
                ? "Verification is earned through review. It cannot be purchased."
                : "真实性标识来自审核，不可通过付费直接购买。"}
            </p>
          </div>
          <div className="organization-row">
            {home.organizations.map((organization, index) => (
              <article className="organization-tile" key={organization.id}>
                <div className="organization-monogram" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div>
                  <p className="verified-label">
                    <span aria-hidden="true">✓</span> {dictionary.jobs.verified}
                  </p>
                  <h3>
                    <Link href={`/organizations/${organization.slug}`}>
                      {locale === "en" && organization.nameEn
                        ? organization.nameEn
                        : organization.name}
                    </Link>
                  </h3>
                  <p>
                    {locale === "en" ? organization.disciplineEn : organization.disciplineZh}
                    <br />
                    {organization.city}, {organization.country}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="pathways-section">
        <div className="container pathways-grid">
          <article className="pathway pathway-seeker">
            <span className="index-number">A</span>
            <p className="section-kicker">For jobseekers</p>
            <h2>{dictionary.home.seekerTitle}</h2>
            <p>{dictionary.home.seekerBody}</p>
            <Link className="button button-light" href="/auth/register?role=seeker">
              {locale === "en" ? "Create a seeker profile" : "创建求职者档案"}
            </Link>
          </article>
          <article className="pathway pathway-recruiter">
            <span className="index-number">B</span>
            <p className="section-kicker">For organizations</p>
            <h2>{dictionary.home.recruiterTitle}</h2>
            <p>{dictionary.home.recruiterBody}</p>
            <Link className="button button-dark" href="/auth/register?role=recruiter">
              {locale === "en" ? "Start recruiting" : "开始招聘"}
            </Link>
          </article>
        </div>
      </section>

      <section className="section resource-feature">
        <div className="container resource-grid">
          <div>
            <p className="section-kicker">{dictionary.home.resource}</p>
            <h2>{locale === "en" ? DEMO_RESOURCE.titleEn : DEMO_RESOURCE.titleZh}</h2>
          </div>
          <div>
            <p>{locale === "en" ? DEMO_RESOURCE.excerptEn : DEMO_RESOURCE.excerptZh}</p>
            <Link className="arrow-link" href={`/resources/${DEMO_RESOURCE.slug}`}>
              {locale === "en" ? "Read the guide" : "阅读指南"} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
