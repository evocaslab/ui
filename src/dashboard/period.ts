// The one period and comparison of a dashboard, which every widget gets (docs/design/dashboards.md). Pure functions.
import { resolveDateRange, type DateRange, type WeekStart } from "../lists/relativeDates";

/** "prev": compare with the same number of days just before the period. */
export type DashboardCompare = "prev" | "none";

/** What the bar sets; a saved dashboard keeps it. `period` is a date-range token ("last-7d", "2026-01-01..2026-01-31"). */
export interface DashboardControls {
  period: string;
  compare: DashboardCompare;
}

/** `definition.controls`: gives the dashboard the period bar, with these as the app's own values. */
export interface DashboardControlsDefinition {
  period: string;
  /** Default "none". */
  compare?: DashboardCompare;
  /** The relative tokens the bar offers; default `DEFAULT_DATE_PRESETS`. */
  presets?: readonly string[];
  /** IANA zone that says which day is today; default the browser's. */
  timeZone?: string;
  /** First day of the week: 0 = Sunday, 1 = Monday (default). */
  weekStart?: WeekStart;
}

/** What each widget slot gets: the token, its days (both inclusive), and the days to compare with when that is on. */
export interface DashboardPeriod extends DateRange {
  token: string;
  compare?: DateRange;
}

const DAY_MS = 86_400_000;
const day = (time: number): string => new Date(time).toISOString().slice(0, 10);

/** The same number of days, ending the day before `from`. */
function previousRange({ from, to }: DateRange): DateRange {
  const start = Date.parse(from);
  const length = Date.parse(to) - start + DAY_MS;
  return { from: day(start - length), to: day(start - DAY_MS) };
}

export function isPeriodToken(value: unknown): value is string {
  // Which day is today does not change whether a token can be read.
  return typeof value === "string" && resolveDateRange(value, { today: "2000-01-01" }) !== undefined;
}

/** The controls a saved or typed value holds; what cannot be read is left out. */
export function readControls(value: unknown): Partial<DashboardControls> {
  if (typeof value !== "object" || value === null) return {};
  const { period, compare } = value as { period?: unknown; compare?: unknown };
  return { ...(isPeriodToken(period) ? { period } : {}), ...(compare === "prev" || compare === "none" ? { compare } : {}) };
}

/** The days of the controls. A period that has started ends today at the latest: there is no data for the days ahead. */
export function resolvePeriod(controls: DashboardControls, options: { today: string; weekStart: WeekStart }): DashboardPeriod | undefined {
  const range = resolveDateRange(controls.period, options);
  if (range === undefined) return undefined;
  const { from } = range;
  const to = range.to > options.today && from <= options.today ? options.today : range.to;
  return { token: controls.period, from, to, ...(controls.compare === "prev" ? { compare: previousRange({ from, to }) } : {}) };
}
