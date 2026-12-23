import type { VersionDetail } from "./version";
import { formatVersionDate } from "./versionDate";

/** One key-value row of the About panel (`full` level: environment, host, uptime, flags ...). */
export interface AboutRow {
  label: string;
  value: string;
}

/** What `buildAboutDiagnostics` writes down. */
export interface AboutDiagnosticsInput {
  name: string;
  page?: VersionDetail | undefined;
  server?: VersionDetail | undefined;
  api?: VersionDetail | undefined;
  /** Extra rows; written only at the `full` level. */
  rows?: readonly AboutRow[] | undefined;
  detail?: "basic" | "full" | undefined;
  /** Zone of the dates; without it the viewer's own. */
  timeZone?: string | undefined;
  /** Row labels for `page`, `server` and `api` (the shell text, so the copy matches the screen). */
  labels?: { page: string; server: string; api: string } | undefined;
}

function line(label: string, detail: VersionDetail, timeZone: string | undefined): string {
  // English and no age: the copy goes into a bug report and is read later.
  const date = detail.date === undefined ? undefined : formatVersionDate(detail.date, { locale: "en-GB", timeZone });
  const parts = [detail.version, detail.build === undefined ? undefined : `build ${detail.build}`, date];
  return `${label}: ${parts.filter((part) => part !== undefined).join(" · ")}`;
}

/** The rows of the About panel as plain text, one `label: value` line each, for a bug report. */
export function buildAboutDiagnostics(input: AboutDiagnosticsInput): string {
  const labels = input.labels ?? { page: "Page", server: "Server", api: "API" };
  const lines = [input.name];
  if (input.page !== undefined) lines.push(line(labels.page, input.page, input.timeZone));
  if (input.server !== undefined) lines.push(line(labels.server, input.server, input.timeZone));
  if (input.api !== undefined) lines.push(line(labels.api, input.api, input.timeZone));
  if (input.detail === "full") for (const row of input.rows ?? []) lines.push(`${row.label}: ${row.value}`);
  return lines.join("\n");
}
