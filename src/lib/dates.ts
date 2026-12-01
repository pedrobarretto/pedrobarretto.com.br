import { LANG_TAGS, type Lang } from "./i18n";

/** Front matter dates are plain `YYYY-MM-DD`. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * "Nov 30" in English, "30 nov" in Portuguese — the compact date used on post
 * cards. Date-only values are read as UTC so the day never shifts with the
 * reader's timezone. No Node APIs here, so client components can use it.
 */
export function formatShortDate(date: string, lang: Lang = "en"): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return date;

  const parts = new Intl.DateTimeFormat(LANG_TAGS[lang], {
    month: "short",
    day: "numeric",
    ...(DATE_ONLY.test(date) ? { timeZone: "UTC" } : {}),
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  // pt-BR abbreviates as "nov.": the dot is dropped to match the English look.
  const month = part("month").replace(".", "");
  return lang === "en" ? `${month} ${part("day")}` : `${part("day")} ${month}`;
}
