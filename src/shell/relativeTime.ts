import { getCurrentScope, onScopeDispose, ref, type InjectionKey, type Ref } from "vue";

const STEPS: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
  ["year", 365 * 86_400],
  ["month", 30 * 86_400],
  ["week", 7 * 86_400],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
];

const NO_OFFSET = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/;

/** The instant a value names. A date-time string without an offset (`2026-11-02T11:55:00`, as many APIs send it) is UTC, never the viewer's local time. */
export function toInstant(value: Date | string | number): Date {
  return new Date(typeof value === "string" ? value.replace(NO_OFFSET, "$1T$2Z") : value);
}

/** "3 days ago" / "in 2 hours" in `locale` (Intl); under a minute it is "now" style (`numeric: "auto"`). `value` is a Date, a timestamp or an ISO string; without an offset it is UTC. */
export function relativeTime(value: Date | string | number, locale: string | undefined, now: number = Date.now()): string {
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const seconds = Math.round((toInstant(value).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  for (const [unit, size] of STEPS) {
    if (abs >= size) return formatter.format(Math.trunc(seconds / size), unit);
  }
  return formatter.format(0, "second");
}

const DAY_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Is `value` a calendar day without a time (`YYYY-MM-DD`)? Such a value is that day in every time zone. */
export function isDayOnly(value: Date | string | number): value is string {
  return typeof value === "string" && DAY_ONLY.test(value) && !Number.isNaN(Date.parse(value));
}

/** A day-only value as a UTC date, so formatting it with `timeZone: "UTC"` shows that same day anywhere. */
export function dayOnlyDate(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

/** Whole days from today (the local calendar day at `now`) to a day-only value; negative in the past. */
export function daysFromToday(value: string, now: number = Date.now()): number {
  const today = new Date(now);
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((dayOnlyDate(value).getTime() - todayUtc) / 86_400_000);
}

/** "12 Oct" (the year is added when it is not the year of `now`) in `timeZone` (an IANA name; default the viewer's own); a day-only value is formatted as its own day in any zone. A number as the third argument is `now`. */
export function shortDate(value: Date | string | number, locale: string | undefined, when: number | { now?: number; timeZone?: string | undefined } = {}): string {
  const { now = Date.now(), timeZone } = typeof when === "number" ? { now: when } : when;
  const dayOnly = isDayOnly(value);
  const date = dayOnly ? dayOnlyDate(value) : toInstant(value);
  const zone = dayOnly ? "UTC" : timeZone;
  const year = date.toLocaleDateString("en", { year: "numeric", timeZone: zone });
  const thisYear = new Date(now).toLocaleDateString("en", { year: "numeric", timeZone: dayOnly ? undefined : timeZone });
  return date.toLocaleDateString(locale, { day: "numeric", month: "short", ...(year === thisYear ? {} : { year: "numeric" }), timeZone: zone });
}

/** App-wide defaults of `UiRelativeTime` (`provide(uiRelativeTimeDefaultsKey, {...})` once); a prop of one component wins. */
export interface RelativeTimeDefaults {
  locale?: string | undefined;
  timeZone?: string | undefined;
  absoluteAfterDays?: number | undefined;
  empty?: string | undefined;
}

export const uiRelativeTimeDefaultsKey: InjectionKey<RelativeTimeDefaults> = Symbol("uiRelativeTimeDefaults");

/** `Date.now()` as a ref that refreshes every `intervalMs` (default a minute), so "5 minutes ago" keeps ageing; the timer goes with the scope. */
export function useNow(intervalMs = 60_000): Ref<number> {
  const now = ref(Date.now());
  const timer = setInterval(() => void (now.value = Date.now()), intervalMs);
  if (getCurrentScope() !== undefined) onScopeDispose(() => clearInterval(timer));
  return now;
}
