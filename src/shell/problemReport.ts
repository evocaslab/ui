/**
 * "Report a problem": the pure part. `buildProblemReport` collects what a developer needs (version, page, user, browser,
 * viewport, language, time zone, time, optional recent errors) as a list of fields the user can read and untick;
 * `reportText` joins the written parts and the ticked fields; `issueLink` makes a prefilled new-issue address that is
 * cut to a safe length. Nothing is sent from here: the app posts through its own callback (see `UiProblemReport`).
 */
import { encodeLocation } from "./location";
import type { Shortcut } from "./shortcuts";

/** One line of the report: what it is, its value, and whether the user leaves it in. */
export interface ProblemReportField {
  key: string;
  label: string;
  value: string;
  /** Ticked: the field goes into the report. Recent errors start unticked, everything else ticked. */
  included: boolean;
}

/** What the app sends: the written parts, the ticked fields only, and the same as plain text. */
export interface ProblemReport {
  title: string;
  what: string;
  expected: string;
  fields: Pick<ProblemReportField, "key" | "label" | "value">[];
  text: string;
}

/** The answer of the app's `submit`: an id and/or a link to what it created (shown to the user). */
export interface ProblemReportReceipt {
  id?: string | undefined;
  url?: string | undefined;
}

/** The app's way to send a report; the library never posts. A rejection is shown as "could not send". */
export type ProblemReportSubmit = (report: ProblemReport) => Promise<ProblemReportReceipt | undefined>;

/** Browser facts; each defaults to what the page reads (`navigator`, `window`, `Intl`) and can be set for a test. */
export interface ProblemReportEnvironment {
  userAgent?: string;
  brands?: string;
  viewport?: string;
  language?: string;
  timeZone?: string;
  colorScheme?: string;
  reducedMotion?: boolean;
  now?: Date;
}

export interface ProblemReportOptions {
  /** App name and version (a `VersionDetail` or a plain string). */
  app?: string | undefined;
  version?: string | undefined;
  build?: string | undefined;
  /** The page as a location: its id (a path), the query it has and the keys that may be sent. Other keys are dropped. */
  page?: { id: string; title?: string | undefined; query?: Record<string, unknown> | undefined; allowedKeys?: readonly string[] | undefined } | undefined;
  /** The user; the email is never sent unless it is given here. */
  user?: { id?: string | undefined; name?: string | undefined; role?: string | undefined; email?: string | undefined } | undefined;
  /** Recent error messages (a toast history's errors); each becomes an unticked field. */
  errors?: readonly { message: string; at?: number | undefined }[] | undefined;
  /** Facts read from the browser unless given. */
  env?: ProblemReportEnvironment | undefined;
  /** Another label (a translation) for a field key. */
  labels?: Partial<Record<string, string>> | undefined;
  /** Hand the user's own words to the title: the report title (default "Problem report"). */
  title?: string | undefined;
}

const REDACTED = "[redacted]";

const SECRET_PATTERNS: readonly [RegExp, string][] = [
  [/\bBearer\s+[\w.~+/=-]+/gi, `Bearer ${REDACTED}`],
  [/\b(token|secret|password|passwd|pwd|api[_-]?key|apikey|auth|authorization|session|sid|code|signature)(\s*[=:]\s*)(?!Bearer\b)[^\s&;,"']+/gi, `$1$2${REDACTED}`],
  // A JWT or a long key: three dotted base64url parts, or 32+ characters of the base64 alphabet.
  [/\b[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}\b/g, REDACTED],
  [/(?<![\w/+-])[A-Za-z0-9+/_-]{32,}={0,2}(?![\w/+-])/g, REDACTED],
];

/** Replaces what looks like a secret (`token=...`, a `Bearer` header, a JWT, a long base64 string) with `[redacted]`. */
export function redactSecrets(text: string): string {
  return SECRET_PATTERNS.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}

const LABELS: Record<string, string> = {
  app: "App",
  version: "Version",
  page: "Page",
  pageTitle: "Page title",
  userId: "User id",
  userName: "User name",
  userRole: "Role",
  userEmail: "Email",
  browser: "Browser",
  viewport: "Viewport",
  language: "Language",
  timeZone: "Time zone",
  colorScheme: "Colour scheme",
  reducedMotion: "Reduced motion",
  time: "Time",
  error: "Recent error",
};

type Facts = Required<Omit<ProblemReportEnvironment, "now">> & { now: Date };

/** The browser's own facts (user agent, brands, language); each is the given value when there is one. */
function readBrowser(env: ProblemReportEnvironment): Pick<Facts, "userAgent" | "brands" | "language"> {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  const data = (nav as (Navigator & { userAgentData?: { brands?: { brand: string; version: string }[] } }) | undefined)?.userAgentData;
  return {
    userAgent: env.userAgent ?? nav?.userAgent ?? "",
    brands: env.brands ?? (data?.brands ?? []).map((entry) => `${entry.brand} ${entry.version}`).join(", "),
    language: env.language ?? nav?.language ?? "",
  };
}

/** The screen, time zone, preferences and clock. */
function readDisplay(env: ProblemReportEnvironment): Pick<Facts, "viewport" | "timeZone" | "colorScheme" | "reducedMotion" | "now"> {
  const win = typeof window === "undefined" ? undefined : window;
  const media = (query: string): boolean => typeof win?.matchMedia === "function" && win.matchMedia(query).matches;
  const size = win === undefined ? "" : `${win.innerWidth}x${win.innerHeight} at ${win.devicePixelRatio}x`;
  return {
    viewport: env.viewport ?? size,
    timeZone: env.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    colorScheme: env.colorScheme ?? (media("(prefers-color-scheme: dark)") ? "dark" : "light"),
    reducedMotion: env.reducedMotion ?? media("(prefers-reduced-motion: reduce)"),
    now: env.now ?? new Date(),
  };
}

/**
 * The fields of a report, in reading order. Empty values are left out; every value is redacted; the page keeps only
 * the allow-listed query keys; the email is a field only when the app passed one; errors start unticked.
 */
export function buildProblemReport(options: ProblemReportOptions = {}): ProblemReportField[] {
  const env = { ...readBrowser(options.env ?? {}), ...readDisplay(options.env ?? {}) };
  const fields: ProblemReportField[] = [];
  const add = (key: string, value: string | undefined, error = false): void => {
    if (value === undefined || value === "") return;
    const labelKey = error ? "error" : key;
    fields.push({ key, label: options.labels?.[labelKey] ?? LABELS[labelKey] ?? labelKey, value: redactSecrets(value), included: !error });
  };
  add("app", options.app);
  add("version", [options.version, options.build === undefined ? undefined : `build ${options.build}`].filter(Boolean).join(", "));
  if (options.page !== undefined) {
    add("page", encodeLocation(options.page.id, options.page.query, options.page.allowedKeys ?? []));
    add("pageTitle", options.page.title);
  }
  add("userId", options.user?.id);
  add("userName", options.user?.name);
  add("userRole", options.user?.role);
  add("userEmail", options.user?.email);
  add("browser", [env.userAgent, env.brands === "" ? "" : `(${env.brands})`].filter(Boolean).join(" "));
  add("viewport", env.viewport);
  add("language", env.language);
  add("timeZone", env.timeZone);
  add("colorScheme", env.colorScheme);
  add("reducedMotion", env.reducedMotion ? "yes" : "no");
  add("time", env.now.toISOString());
  for (const [index, error] of (options.errors ?? []).entries()) {
    const at = error.at === undefined ? "" : `${new Date(error.at).toISOString()} `;
    add(`error-${index}`, `${at}${error.message}`, true);
  }
  return fields;
}

/** The report as plain text: what happened, what was expected, then one `Label: value` line per ticked field. */
export function reportText(what: string, expected: string, fields: readonly ProblemReportField[]): string {
  const parts: string[] = [];
  if (what.trim() !== "") parts.push(`What happened:\n${what.trim()}`);
  if (expected.trim() !== "") parts.push(`What I expected:\n${expected.trim()}`);
  const lines = fields.filter((field) => field.included).map((field) => `${field.label}: ${field.value}`);
  if (lines.length > 0) parts.push(`Details:\n${lines.join("\n")}`);
  return parts.join("\n\n");
}

/** The report to send: ticked fields only, and their text. */
export function assembleReport(words: { title: string; what: string; expected: string }, fields: readonly ProblemReportField[]): ProblemReport {
  const { title, what, expected } = words;
  const ticked = fields.filter((field) => field.included).map(({ key, label, value }) => ({ key, label, value }));
  return { title, what, expected, fields: ticked, text: reportText(what, expected, fields) };
}

/** A new-issue address with `title` and `body` filled in. */
export interface IssueLink {
  url: string;
  /** True when the body was cut to fit `maxLength`. */
  cut: boolean;
}

/**
 * `base` plus `?title=...&body=...` (GitHub's new-issue form). The whole address stays within `maxLength` characters
 * (default 6000, under what servers and browsers accept): a longer body is cut and ends with "[cut]".
 */
export function issueLink(base: string, content: { title: string; body: string }, maxLength = 6000): IssueLink {
  const { title, body } = content;
  const build = (text: string): string => {
    const url = new URL(base);
    url.searchParams.set("title", title);
    url.searchParams.set("body", text);
    return url.toString();
  };
  const full = build(body);
  if (full.length <= maxLength) return { url: full, cut: false };
  let low = 0;
  let high = body.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (build(`${body.slice(0, middle)}\n[cut]`).length <= maxLength) low = middle;
    else high = middle - 1;
  }
  return { url: build(`${body.slice(0, low)}\n[cut]`), cut: true };
}

/** True when a "Report a problem" entry point should show: the app can send (`submit`) or has an `issueUrl`. */
export function canReportProblem(submit: ProblemReportSubmit | undefined, issueUrl: string | undefined): boolean {
  return submit !== undefined || (issueUrl !== undefined && issueUrl !== "");
}

/**
 * The shortcut entry point: a `Shortcut` for `useShortcuts` that opens the report (`run`). Default keys `mod+shift+y`;
 * it also shows in the command palette and the shortcuts help under `label` ("Report a problem").
 */
export function problemReportShortcut(run: () => void, label = "Report a problem", keys = "mod+shift+y"): Shortcut {
  return { id: "report-problem", label, group: "Help", keys, run };
}
