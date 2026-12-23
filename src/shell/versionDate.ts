import { relativeTime, toInstant } from "./relativeTime";

/** A date with a clock time; a bare day or free text is not one. */
const INSTANT = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

export interface VersionDateOptions {
  locale?: string | undefined;
  /** IANA zone such as "Europe/Kyiv"; without it the viewer's own. */
  timeZone?: string | undefined;
  /** When given, the age ("3 hours ago") follows the date. */
  now?: number | undefined;
}

/**
 * The `date` of a `VersionDetail` for people: an ISO date-time becomes local time with the zone name, plus its age.
 * Anything else (a day, a label an app formatted itself) is returned unchanged. Without an offset it is UTC.
 */
export function formatVersionDate(value: string, options: VersionDateOptions = {}): string {
  if (!INSTANT.test(value)) return value;
  const date = toInstant(value);
  if (Number.isNaN(date.getTime())) return value;
  const absolute = date.toLocaleString(options.locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
    ...(options.timeZone === undefined ? {} : { timeZone: options.timeZone }),
  });
  return options.now === undefined ? absolute : `${absolute}, ${relativeTime(date, options.locale, options.now)}`;
}
