/** Time and date text that follows the user's settings, not the browser locale. The canonical value is `HH:mm` (24h). */

/** `h23`: 21:05. `h12`: 9:05 PM. */
export type HourCycle = "h23" | "h12";

export interface TimeSettings {
  /** Default `h23`. */
  hourCycle?: HourCycle;
  /** BCP 47 tag for the date part (default: the browser's). */
  locale?: string;
}

const pad = (n: number): string => String(n).padStart(2, "0");

function parts(value: Date | string): { hours: number; minutes: number } | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : { hours: value.getHours(), minutes: value.getMinutes() };
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? { hours, minutes } : null;
}

/** `"21:05"` or a `Date` as text in the chosen cycle; `""` for an invalid value. */
export function formatTime(value: Date | string, settings: TimeSettings = {}): string {
  const time = parts(value);
  if (time === null) return "";
  if ((settings.hourCycle ?? "h23") === "h23") return `${pad(time.hours)}:${pad(time.minutes)}`;
  return `${time.hours % 12 === 0 ? 12 : time.hours % 12}:${pad(time.minutes)} ${time.hours < 12 ? "AM" : "PM"}`;
}

/** A date (`Date` or `YYYY-MM-DD`) in the locale's medium form; `""` for an invalid value. */
export function formatDate(value: Date | string, settings: TimeSettings = {}): string {
  const date = typeof value === "string" ? new Date(`${value.slice(0, 10)}T00:00`) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium" }).format(date);
}

/** Date and time together, the time in the chosen cycle. */
export function formatDateTime(value: Date | string, settings: TimeSettings = {}): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const day = formatDate(date, settings);
  return day === "" ? "" : `${day} ${formatTime(date, settings)}`;
}

/**
 * Typed text to the canonical `HH:mm`, or `null` when it is not a time. Lenient: `9:30`, `930`, `0930`, `21`, `9 pm`,
 * `9:30pm` and `12:00 AM` all parse in either cycle (an AM/PM marker always wins).
 */
export function parseTime(text: string): string | null {
  // Trimmed first: ReDoS.
  const match = /^(\d{1,2})(?:[:.]?(\d{2}))?(?:\s*([ap])\.?(?:m\.?)?)?$/i.exec(text.trim());
  if (match === null) return null;
  let hours = Number(match[1]);
  const minutes = match[2] === undefined ? 0 : Number(match[2]);
  const marker = match[3]?.toLowerCase();
  if (minutes > 59) return null;
  if (marker !== undefined) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (marker === "p" ? 12 : 0);
  } else if (hours > 23) return null;
  return `${pad(hours)}:${pad(minutes)}`;
}
