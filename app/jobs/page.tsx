import type { Metadata } from "next";
import Link from "next/link";
import { JobCard } from "@/components/JobCard";
import { JobFilters } from "@/components/JobFilters";
import { Pagination } from "@/components/Pagination";
import { SearchBar } from "@/components/SearchBar";
import { jobSearchSchema, listActiveTaxonomy, searchJobs } from "@/db/repository";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const params = await searchParams;
  const hasFilters = Object.entries(params).some(
    ([key, value]) => key !== "page" && value !== undefined && value !== "",
  );
  return {
    title: "艺术文化职位",
    description: "搜索经审核、薪酬透明的艺术、文化、创意与遗产行业职位。",
    alternates: { canonical: "/jobs" },
    robots: hasFilters ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export default async function JobsPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const flat = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  const parsed = jobSearchSchema.safeParse(flat);
  const filters = parsed.success ? parsed.data : jobSearchSchema.parse({});
  const [{ locale, dictionary }, results, taxonomy] = await Promise.all([
    getDictionary(),
    searchJobs(filters),
    listActiveTaxonomy(),
  ]);
  const query = Object.fromEntries(
    Object.entries(flat).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );

  return (
    <main id="main-content" className="page-shell jobs-page">
      <div className="container">
        <header className="page-header jobs-header">
          <div>
            <p className="section-kicker">Search / 搜索</p>
            <h1>{dictionary.jobs.title}</h1>
          </div>
          <p className="page-header-copy">{dictionary.jobs.intro}</p>
        </header>
        <SearchBar
          dictionary={dictionary}
          locale={locale}
          compact
          initial={{ q: filters.q, location: filters.location, workMode: filters.workMode }}
        />

        <details className="mobile-filter-toggle">
          <summary>
            {dictionary.jobs.filters} <span aria-hidden="true">＋</span>
          </summary>
          <aside className="sidebar">
            <JobFilters
              dictionary={dictionary}
              locale={locale}
              filters={filters}
              idPrefix="mobile"
              disciplines={taxonomy.disciplines}
              functions={taxonomy.functions}
            />
          </aside>
        </details>

        <div className="jobs-layout">
          <aside className="sidebar desktop-filter" aria-label={dictionary.jobs.filters}>
            <h2>{dictionary.jobs.filters}</h2>
            <JobFilters
              dictionary={dictionary}
              locale={locale}
              filters={filters}
              disciplines={taxonomy.disciplines}
              functions={taxonomy.functions}
            />
          </aside>
          <section aria-labelledby="results-heading">
            <div className="results-toolbar">
              <p id="results-heading" aria-live="polite">
                <strong>{results.total}</strong> {dictionary.jobs.results}
              </p>
              <div className="results-actions">
                <Link className="text-button" href={`/dashboard/seeker/searches?${new URLSearchParams(query)}`}>
                  {dictionary.jobs.saveSearch}
                </Link>
                <form action="/jobs" method="get">
                  {Object.entries(query)
                    .filter(([key]) => !["sort", "page"].includes(key))
                    .map(([key, value]) => (
                      <input key={key} type="hidden" name={key} value={value} />
                    ))}
                  <label htmlFor="sort">{dictionary.jobs.sort}</label>
                  <select id="sort" name="sort" defaultValue={filters.sort}>
                    <option value="relevance">{dictionary.jobs.relevance}</option>
                    <option value="newest">{dictionary.jobs.newest}</option>
                    <option value="closing">{dictionary.jobs.closing}</option>
                  </select>
                  <button className="text-button" type="submit">
                    {locale === "en" ? "Update" : "更新"}
                  </button>
                </form>
              </div>
            </div>

            {results.jobs.length ? (
              <div className="job-list">
                {results.jobs.map((job) => (
                  <JobCard key={job.id} job={job} dictionary={dictionary} locale={locale} />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <p className="section-kicker">0 results</p>
                <h2>{dictionary.jobs.noResults}</h2>
                <p>{dictionary.jobs.noResultsHint}</p>
                <div className="empty-actions">
                  <Link className="button button-dark" href="/jobs">
                    {dictionary.jobs.clear}
                  </Link>
                  <Link
                    className="button button-outline"
                    href={`/auth/sign-in?returnTo=${encodeURIComponent(`/dashboard/seeker/searches?${new URLSearchParams(query)}`)}`}
                  >
                    {dictionary.jobs.saveSearch}
                  </Link>
                </div>
              </div>
            )}
            <Pagination
              current={results.page}
              count={results.pageCount}
              query={query}
              dictionary={dictionary}
            />
          </section>
        </div>
      </div>
    </main>
  );
}
