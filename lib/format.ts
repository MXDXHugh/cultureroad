import {
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  PAY_PERIODS,
  WORK_MODES,
  optionLabel,
} from "@/domain/catalog";
import type { Locale } from "./i18n";

export function formatMoney(
  value: number,
  currency: string,
  locale: Locale,
  maximumFractionDigits = 0,
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits,
  }).format(value);
}

export function formatSalary(
  minimum: number,
  maximum: number,
  currency: string,
  period: string,
  locale: Locale,
) {
  const periodLabel = optionLabel(PAY_PERIODS, period, locale);
  return `${formatMoney(minimum, currency, locale)}–${formatMoney(maximum, currency, locale)} / ${periodLabel}`;
}

export function formatDate(value: string, locale: Locale, withYear = true) {
  return new Intl.DateTimeFormat(locale, {
    year: withYear ? "numeric" : undefined,
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function formatRelativeDate(value: string, locale: Locale) {
  const difference = new Date(value).getTime() - Date.now();
  const days = Math.round(difference / 86_400_000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (Math.abs(days) <= 45) return formatter.format(days, "day");
  return formatDate(value, locale);
}

export function workModeLabel(value: string, locale: Locale) {
  return optionLabel(WORK_MODES, value, locale);
}

export function employmentTypeLabel(value: string, locale: Locale) {
  return optionLabel(EMPLOYMENT_TYPES, value, locale);
}

export function experienceLabel(value: string, locale: Locale) {
  return optionLabel(EXPERIENCE_LEVELS, value, locale);
}
