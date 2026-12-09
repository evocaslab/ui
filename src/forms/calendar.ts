/**
 * Day arithmetic for the month grid of `UiDateField`. A day is the ISO text `YYYY-MM-DD`; all maths runs in UTC so a
 * time zone or a daylight-saving change never shifts a day. Weekdays use the JavaScript numbering: 0 Sunday … 6 Saturday.
 */

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number, width = 2): string => String(n).padStart(width, "0");

function utc(day: string): Date | null {
  const match = ISO_DAY.exec(day);
  if (match === null) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return toDay(date) === day ? date : null;
}

function toDay(date: Date): string {
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** `true` for a real calendar day in `YYYY-MM-DD` form (`2026-02-30` is not). */
export function isDay(text: string): boolean {
  return utc(text) !== null;
}

/** Today in the user's own time zone. */
export function today(now: Date = new Date()): string {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(day: string, count: number): string {
  const date = utc(day);
  if (date === null) return day;
  date.setUTCDate(date.getUTCDate() + count);
  return toDay(date);
}

/** The same day `count` months later, cut to the month's last day (31 Jan + 1 month = 28 or 29 Feb). */
export function addMonths(day: string, count: number): string {
  const date = utc(day);
  if (date === null) return day;
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(date.getUTCDate(), last));
  return toDay(first);
}

/** The day kept within `min` and `max` (either may be empty or missing). ISO days compare as text. */
export function clampDay(day: string, min?: string, max?: string): string {
  if (min !== undefined && isDay(min) && day < min) return min;
  if (max !== undefined && isDay(max) && day > max) return max;
  return day;
}

export function inRange(day: string, min?: string, max?: string): boolean {
  return clampDay(day, min, max) === day;
}

function weekday(day: string): number {
  return utc(day)?.getUTCDay() ?? 0;
}

/** The first day of the week that holds `day`. */
export function weekStart(day: string, firstDay: number): string {
  return addDays(day, -((weekday(day) - firstDay + 7) % 7));
}

/** The last day of the week that holds `day`. */
export function weekEnd(day: string, firstDay: number): string {
  return addDays(weekStart(day, firstDay), 6);
}

/**
 * The weeks of the month that holds `day`: rows of seven. A cell outside the month is `null`, or with `adjacent` the
 * day of the previous or next month that falls there.
 */
export function monthWeeks(day: string, firstDay: number, adjacent = false): (string | null)[][] {
  const first = `${day.slice(0, 8)}01`;
  const length = Number(addDays(addMonths(first, 1), -1).slice(8));
  const lead = (weekday(first) - firstDay + 7) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, (_, index) => (adjacent ? addDays(first, index - lead) : null));
  for (let n = 0; n < length; n += 1) cells.push(addDays(first, n));
  while (cells.length % 7 !== 0) cells.push(adjacent ? addDays(first, cells.length - lead) : null);
  const weeks: (string | null)[][] = [];
  for (let start = 0; start < cells.length; start += 7) weeks.push(cells.slice(start, start + 7));
  return weeks;
}

const SUNDAY_FIRST = new Set(["AG", "AS", "BR", "BS", "BT", "BW", "BZ", "CA", "CN", "CO", "DM", "DO", "ET", "GT", "GU", "HK", "HN", "ID", "IL", "IN", "JM", "JP", "KE", "KH", "KR", "LA", "MH", "MM", "MO", "MT", "MX", "MZ", "NI", "NP", "PA", "PE", "PH", "PK", "PR", "PT", "PY", "SA", "SG", "SV", "TH", "TT", "TW", "UM", "US", "VE", "VI", "WS", "YE", "ZA", "ZW"]);
const SATURDAY_FIRST = new Set(["AE", "AF", "BH", "DJ", "DZ", "EG", "IQ", "IR", "JO", "KW", "LY", "OM", "QA", "SD", "SY"]);

/** The parts of `Intl.Locale` week data this module reads (`getWeekInfo()` in newer engines, `weekInfo` in older ones). */
interface WeekInfoHolder {
  baseName: string;
  getWeekInfo?: () => unknown;
  weekInfo?: unknown;
}

function engineFirstDay(locale: Intl.Locale): number | undefined {
  const holder: WeekInfoHolder = locale;
  const info = typeof holder.getWeekInfo === "function" ? holder.getWeekInfo() : holder.weekInfo;
  if (typeof info !== "object" || info === null || !("firstDay" in info) || typeof info.firstDay !== "number") return undefined;
  return info.firstDay % 7;
}

/** The first day of the week for a BCP 47 locale (`undefined`: the browser's), from `Intl`, else a CLDR region list. */
export function firstDayOfWeek(locale?: string): number {
  let parsed: Intl.Locale;
  try {
    parsed = new Intl.Locale(locale ?? new Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return 1;
  }
  const fromEngine = engineFirstDay(parsed);
  if (fromEngine !== undefined) return fromEngine;
  const region = parsed.maximize().region ?? "";
  if (SUNDAY_FIRST.has(region)) return 0;
  return SATURDAY_FIRST.has(region) ? 6 : 1;
}

/** Short and long weekday names in grid order, from `Intl`. */
export function weekdayNames(locale: string | undefined, firstDay: number): { short: string; long: string }[] {
  const short = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const long = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(2023, 0, 1 + ((firstDay + index) % 7)));
    return { short: short.format(date), long: long.format(date) };
  });
}

/** "September 2026" for the month that holds `day`. */
export function monthTitle(day: string, locale?: string): string {
  const date = utc(day);
  return date === null ? "" : new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

/** "Monday, 28 September 2026": the name a grid cell is read with. */
export function fullDay(day: string, locale?: string): string {
  const date = utc(day);
  return date === null ? "" : new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" }).format(date);
}
