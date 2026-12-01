/** Front matter dates are plain `YYYY-MM-DD`. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * "Nov 30" — the compact date used on post cards. Date-only values are read as
 * UTC so the day never shifts with the reader's timezone. No Node APIs here, so
 * client components can use it.
 */
export function formatShortDate(date: string): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return date;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(DATE_ONLY.test(date) ? { timeZone: "UTC" } : {}),
  }).format(value);
}
