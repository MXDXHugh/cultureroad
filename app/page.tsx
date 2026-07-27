import Link from "next/link";
import { JobCard } from "@/components/JobCard";
import { SearchBar } from "@/components/SearchBar";
import { getHomeData } from "@/db/repository";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ locale, dictionary }, home] = await Promise.all([getDictionary(), getHomeData()]);
  const popular = home.disciplines;

  return (
    <main id="main-content">
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="section-kicker">{dictionary.home.eyebrow}</p>
            <h1>
              {locale === "en" ? (
                dictionary.home.title
              ) : (
                <>
                  <span>{dictionary.home.titleLine1}</span>
                  <span>{dictionary.home.titleLine2}</span>
                </>
              )}
            </h1>
            <p className="hero-value">{dictionary.home.value}</p>
          </div>
          <div className="hero-actions">
            <Link className="button button-dark" href="/jobs">
              {dictionary.home.browseJobs} <span aria-hidden="true">↗</span>
            </Link>
            <Link className="arrow-link" href="/opportunities">
              {dictionary.nav.opportunities} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <div className="container hero-search">
          <SearchBar dictionary={dictionary} locale={locale} />
        </div>
      </section>

      <section className="section section-jobs">
        <div className="container">
          <div className="section-heading home-section-heading">
            <span className="section-number" aria-hidden="true">01</span>
            <div>
              <p className="section-kicker">Open roles / 公开职位</p>
              <h2>{dictionary.home.latest}</h2>
            </div>
            <Link className="arrow-link" href="/jobs">
              {dictionary.home.browseAllJobs} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="job-list">
            {home.jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                dictionary={dictionary}
                locale={locale}
                showSummary={false}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="section discipline-section">
        <div className="container">
          <div className="section-heading home-section-heading">
            <span className="section-number" aria-hidden="true">02</span>
            <div>
              <p className="section-kicker">Fields / 领域</p>
              <h2>{dictionary.home.disciplines}</h2>
            </div>
            <Link className="arrow-link" href="/jobs">
              {dictionary.home.allFields} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <ol className="discipline-grid">
            {popular.map((item, index) => (
              <li key={item.id}>
                <Link href={`/jobs?discipline=${item.slug}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{locale === "en" ? item.nameEn : item.nameZh}</strong>
                  <span aria-hidden="true">↗</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section verified-section">
        <div className="container">
          <div className="section-heading home-section-heading">
            <span className="section-number" aria-hidden="true">03</span>
            <div>
              <p className="section-kicker">Organizations / 机构</p>
              <h2>{dictionary.home.verified}</h2>
            </div>
            <Link className="arrow-link" href="/organizations">
              {dictionary.home.viewOrganizations} <span aria-hidden="true">→</span>
            </Link>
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

      {home.resource && (
        <section className="section resource-feature">
          <div className="container resource-grid">
            <div>
              <p className="section-kicker">{dictionary.home.resource}</p>
              <h2>{locale === "en" ? home.resource.titleEn : home.resource.titleZh}</h2>
            </div>
            <div>
              <Link className="arrow-link" href={`/resources/${home.resource.slug}`}>
                {dictionary.home.readGuide} <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
