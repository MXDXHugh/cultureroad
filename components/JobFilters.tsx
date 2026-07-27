import {
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  PAY_PERIODS,
  WORK_MODES,
} from "@/domain/catalog";
import Link from "next/link";
import type { JobSearchInput } from "@/db/repository";
import type { TaxonomyOption } from "@/db/repository";
import type { Dictionary, Locale } from "@/lib/i18n";

export function JobFilters({
  dictionary,
  locale,
  filters,
  idPrefix = "desktop",
  disciplines,
  functions,
}: {
  dictionary: Dictionary;
  locale: Locale;
  filters: JobSearchInput;
  idPrefix?: string;
  disciplines: TaxonomyOption[];
  functions: TaxonomyOption[];
}) {
  const label = (zh: string, en: string) => (locale === "en" ? en : zh);

  return (
    <form className="filter-form" action="/jobs" method="get">
      <div className="form-field">
        <label htmlFor={`${idPrefix}-q`}>{dictionary.jobs.keyword}</label>
        <input id={`${idPrefix}-q`} name="q" type="search" defaultValue={filters.q} />
      </div>
      <div className="form-field">
        <label htmlFor={`${idPrefix}-location`}>{dictionary.jobs.location}</label>
        <input
          id={`${idPrefix}-location`}
          name="location"
          defaultValue={filters.location}
          placeholder={label("城市、国家或地区", "City, country or region")}
        />
      </div>
      <div className="form-field">
        <label htmlFor={`${idPrefix}-workMode`}>{dictionary.jobs.workMode}</label>
        <select id={`${idPrefix}-workMode`} name="workMode" defaultValue={filters.workMode ?? ""}>
          <option value="">{dictionary.common.all}</option>
          {WORK_MODES.map(([value, zh, en]) => (
            <option value={value} key={value}>
              {label(zh, en)}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor={`${idPrefix}-discipline`}>{dictionary.jobs.discipline}</label>
        <select
          id={`${idPrefix}-discipline`}
          name="discipline"
          defaultValue={filters.discipline ?? ""}
        >
          <option value="">{dictionary.common.all}</option>
          {disciplines.map((item) => (
            <option value={item.slug} key={item.id}>
              {locale === "en" ? item.nameEn : item.nameZh}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor={`${idPrefix}-function`}>{dictionary.jobs.function}</label>
        <select
          id={`${idPrefix}-function`}
          name="function"
          defaultValue={filters.function ?? ""}
        >
          <option value="">{dictionary.common.all}</option>
          {functions.map((item) => (
            <option value={item.slug} key={item.id}>
              {locale === "en" ? item.nameEn : item.nameZh}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor={`${idPrefix}-employmentType`}>{dictionary.jobs.employmentType}</label>
        <select
          id={`${idPrefix}-employmentType`}
          name="employmentType"
          defaultValue={filters.employmentType ?? ""}
        >
          <option value="">{dictionary.common.all}</option>
          {EMPLOYMENT_TYPES.map(([value, zh, en]) => (
            <option value={value} key={value}>
              {label(zh, en)}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor={`${idPrefix}-experience`}>{dictionary.jobs.experience}</label>
        <select
          id={`${idPrefix}-experience`}
          name="experience"
          defaultValue={filters.experience ?? ""}
        >
          <option value="">{dictionary.common.all}</option>
          {EXPERIENCE_LEVELS.map(([value, zh, en]) => (
            <option value={value} key={value}>
              {label(zh, en)}
            </option>
          ))}
        </select>
      </div>
      <div className="form-row">
        <div className="form-field">
          <label htmlFor={`${idPrefix}-salaryMin`}>{dictionary.jobs.salaryMin}</label>
          <input
            id={`${idPrefix}-salaryMin`}
            name="salaryMin"
            type="number"
            min="0"
            step="1"
            defaultValue={filters.salaryMin}
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${idPrefix}-currency`}>{dictionary.jobs.currency}</label>
          <select
            id={`${idPrefix}-currency`}
            name="currency"
            defaultValue={filters.currency ?? ""}
          >
            <option value="">{dictionary.common.all}</option>
            <option value="CNY">CNY</option>
            <option value="HKD">HKD</option>
            <option value="SGD">SGD</option>
            <option value="USD">USD</option>
            <option value="GBP">GBP</option>
            <option value="EUR">EUR</option>
          </select>
        </div>
      </div>
      <div className="form-field">
        <label htmlFor={`${idPrefix}-payPeriod`}>{dictionary.jobs.payPeriod}</label>
        <select
          id={`${idPrefix}-payPeriod`}
          name="payPeriod"
          defaultValue={filters.payPeriod ?? ""}
        >
          <option value="">{dictionary.common.all}</option>
          {PAY_PERIODS.map(([value, zh, en]) => (
            <option value={value} key={value}>
              {label(zh, en)}
            </option>
          ))}
        </select>
      </div>
      <label className="checkbox-row">
        <input name="visa" type="checkbox" value="1" defaultChecked={filters.visa === "1"} />
        <span>{dictionary.jobs.visa}</span>
      </label>
      <label className="checkbox-row">
        <input
          name="accessibility"
          type="checkbox"
          value="1"
          defaultChecked={filters.accessibility === "1"}
        />
        <span>{dictionary.jobs.accessibility}</span>
      </label>
      <div className="form-field filter-spaced">
        <label htmlFor={`${idPrefix}-postedWithin`}>{dictionary.jobs.postedWithin}</label>
        <select
          id={`${idPrefix}-postedWithin`}
          name="postedWithin"
          defaultValue={filters.postedWithin ?? ""}
        >
          <option value="">{dictionary.common.all}</option>
          <option value="1">{label("过去 24 小时", "Past 24 hours")}</option>
          <option value="7">{label("过去 7 天", "Past 7 days")}</option>
          <option value="30">{label("过去 30 天", "Past 30 days")}</option>
        </select>
      </div>
      <div className="form-field">
        <label htmlFor={`${idPrefix}-deadlineWithin`}>{dictionary.jobs.deadlineWithin}</label>
        <select
          id={`${idPrefix}-deadlineWithin`}
          name="deadlineWithin"
          defaultValue={filters.deadlineWithin ?? ""}
        >
          <option value="">{dictionary.common.all}</option>
          <option value="7">{label("未来 7 天", "Next 7 days")}</option>
          <option value="14">{label("未来 14 天", "Next 14 days")}</option>
          <option value="30">{label("未来 30 天", "Next 30 days")}</option>
        </select>
      </div>
      <input type="hidden" name="sort" value={filters.sort} />
      <div className="filter-actions">
        <button className="button button-accent" type="submit">
          {dictionary.jobs.apply}
        </button>
        <Link className="button button-outline" href="/jobs">
          {dictionary.jobs.clear}
        </Link>
      </div>
    </form>
  );
}
