import { dayOnlyDate, isDayOnly, toInstant } from "./shell/relativeTime";

export type RunStepState = "waiting" | "running" | "done" | "failed" | "skipped" | "unknown";

export interface RunStep {
  /** Unique within the list: it keys the row and names the step in `retry`. */
  id: string;
  name: string;
  /** Absent, or a value the list does not know, is drawn as unknown: never as done. */
  state?: RunStepState | undefined;
  /** How long the step took. */
  seconds?: number | undefined;
  /** When it ran: a Date, a timestamp or an ISO string (without an offset it is UTC; a bare `YYYY-MM-DD` is shown as that day, without a clock time). */
  time?: Date | string | number | undefined;
  input?: string | undefined;
  output?: string | undefined;
  cause?: string | undefined;
  /** Which branch chose or skipped the step. */
  branch?: string | undefined;
  /** Offer Retry on this step; only a failed step shows it. */
  retry?: boolean | undefined;
}

/** Every string `UiRunSteps` shows; pass a partial set to translate. */
export interface RunStepsLabels {
  /** Accessible name of the list. */
  region: string;
  waiting: string;
  running: string;
  done: string;
  failed: string;
  skipped: string;
  unknown: string;
  duration: string;
  time: string;
  input: string;
  output: string;
  cause: string;
  branch: string;
  retry: string;
  /** Accessible name of the Retry button; `{n}` is the step's name. */
  retryStep: string;
  /** Said before a retry; `{n}` lists the names of the finished steps. */
  kept: string;
  nothingKept: string;
  confirm: string;
  cancel: string;
}

export const DEFAULT_RUN_STEPS_LABELS: Readonly<RunStepsLabels> = Object.freeze({
  region: "Steps",
  waiting: "Waiting",
  running: "Running",
  done: "Done",
  failed: "Failed",
  skipped: "Skipped",
  unknown: "Unknown",
  duration: "Duration",
  time: "Time",
  input: "Input",
  output: "Output",
  cause: "Cause",
  branch: "Branch",
  retry: "Retry",
  retryStep: "Retry: {n}",
  kept: "Already done, will not run again: {n}.",
  nothingKept: "No earlier step is done, so none is kept.",
  confirm: "Retry now",
  cancel: "Cancel",
});

const unit = (value: number, name: "second" | "minute" | "hour", locale: string | undefined): string =>
  new Intl.NumberFormat(locale, { style: "unit", unit: name, maximumFractionDigits: 1 }).format(value);

/** "4.2 sec", "2 min 5 sec", "1 hr 3 min"; "" for a missing or impossible value. */
export function stepDuration(seconds: number | undefined, locale: string | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return "";
  // Round as shown first, so 59.97 is "1 min 0 sec", never "60 sec".
  const shown = Math.round(seconds * 10) / 10;
  if (shown < 60) return unit(shown, "second", locale);
  const total = Math.round(seconds);
  if (total < 3600) return `${unit(Math.floor(total / 60), "minute", locale)} ${unit(total % 60, "second", locale)}`;
  return `${unit(Math.floor(total / 3600), "hour", locale)} ${unit(Math.floor((total % 3600) / 60), "minute", locale)}`;
}

/** The step's time for `<time>`: the machine form and the shown one; `undefined` for a missing or unreadable value. */
export function stepTime(value: RunStep["time"], locale: string | undefined): { iso: string; text: string } | undefined {
  if (value === undefined) return undefined;
  if (isDayOnly(value)) return { iso: value, text: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(dayOnlyDate(value)) };
  const instant = toInstant(value);
  if (Number.isNaN(instant.getTime())) return undefined;
  return { iso: instant.toISOString(), text: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" }).format(instant) };
}
