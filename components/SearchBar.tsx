import type { Dictionary, Locale } from "@/lib/i18n";
import { WORK_MODES } from "@/domain/catalog";

export function SearchBar({
  dictionary,
  locale,
  initial,
  compact = false,
}: {
  dictionary: Dictionary;
  locale: Locale;
  initial?: { q?: string; location?: string; workMode?: string };
  compact?: boolean;
}) {
  return (
    <form className={`search-bar ${compact ? "search-bar-compact" : ""}`} action="/jobs" method="get">
      <div className="field search-field-keyword">
        <label htmlFor={compact ? "q-compact" : "q"}>{dictionary.home.keyword}</label>
        <input
          id={compact ? "q-compact" : "q"}
          name="q"
          type="search"
          defaultValue={initial?.q}
          placeholder={locale === "en" ? "e.g. Curator, lighting, archives" : "例如：策展、灯光、档案"}
        />
      </div>
      <div className="field">
        <label htmlFor={compact ? "location-compact" : "location"}>{dictionary.home.location}</label>
        <input
          id={compact ? "location-compact" : "location"}
          name="location"
          defaultValue={initial?.location}
          placeholder={locale === "en" ? "e.g. Shanghai" : "例如：上海"}
        />
      </div>
      <div className="field">
        <label htmlFor={compact ? "workMode-compact" : "workMode"}>{dictionary.home.mode}</label>
        <select
          id={compact ? "workMode-compact" : "workMode"}
          name="workMode"
          defaultValue={initial?.workMode}
        >
          <option value="">{dictionary.common.all}</option>
          {WORK_MODES.map(([value, zh, en]) => (
            <option key={value} value={value}>
              {locale === "en" ? en : zh}
            </option>
          ))}
        </select>
      </div>
      <button className="button button-accent search-submit" type="submit">
        {dictionary.home.search} <span aria-hidden="true">↗</span>
      </button>
    </form>
  );
}
