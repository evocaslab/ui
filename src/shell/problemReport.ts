/**
 * "Report a problem": the pure part. `problemReportFields()` lists what a report can carry (version, page, user,
 * browser, ...), `buildProblemReport()` turns the user's choices into the report and its plain text, `issueLink()`
 * puts that text into a prefilled new-issue URL. Nothing here posts anything: the app sends the report itself.
 * Field labels are English on purpose: the report is read by the people who fix the problem, not by the reporter.
 */

import type { ToastRecord } from "./toasts";

/** What replaces a value that looks like a secret. */
export const REDACTED = "[redacted]";

const SECRET_PATTERNS: readonly [RegExp, string][] = [
  [/\bBearer\s+[\w.~+/=-]+/giu, `Bearer ${REDACTED}`],
  // Any case of "basic", but the value must look like base64 (a capital, a digit or `+/=`), so plain words stay.
  [/\b([Bb][Aa][Ss][Ii][Cc])\s+(?=[a-z]*[A-Z0-9+/=])[A-Za-z0-9+/=]{8,}/gu, `$1 ${REDACTED}`],
  // `token=abc`, `password: abc`, `"api_key":"abc"`: keep the name, drop the value.
  [/\b((?:access[-_]?|refresh[-_]?|id[-_]?|auth[-_]?|api[-_]?|session[-_]?|csrf[-_]?|xsrf[-_]?)?(?:token|secret|password|passwd|pwd|api[-_]?key|apikey|authorization|credentials?|sessionid|sid|jwt|signature)["']?\s*[=:]\s*["']?)(?!(?:Bearer|Basic)\b)[^\s&"',;]+/giu, `$1${REDACTED}`],
  // A JWT: three base64url parts, the first two start with `eyJ`.
  [/\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]*/gu, REDACTED],
  // Long unbroken base64 or hex (a UUID is 36 characters with hyphens and stays).
  [/[A-Za-z0-9+_-]{40,}/gu, REDACTED],
  [/[A-Za-z0-9+]{32,}/gu, REDACTED],
];

/** Replaces `token=...`, Bearer and Basic headers, JWTs and long base64 or hex runs with `[redacted]`. */
export function redactSecrets(text: string): string {
  let result = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) result = result.replace(pattern, replacement);
  return result;
}

/** One error the user may attach (a toast, the error of an error screen). */
export interface ProblemReportError {
  message: string;
  /** Epoch ms. */
  at?: number | undefined;
  /** Ticked from the start (the error the "Report" button was pressed on). Default false. */
  ticked?: boolean | undefined;
}

/** What the browser says about itself; every field is read from `window` and `navigator` when left out. */
export interface ProblemReportEnvironment {
  userAgent?: string | undefined;
  /** `navigator.userAgentData.brands` as `Name version` strings. */
  brands?: readonly string[] | undefined;
  viewport?: string | undefined;
  zoom?: string | undefined;
  language?: string | undefined;
  timeZone?: string | undefined;
  colorScheme?: string | undefined;
  reducedMotion?: string | undefined;
  /** The moment of the report; default now. */
  now?: Date | undefined;
}

/** What the app knows. Everything is optional; a field without a value is not listed. */
export interface ProblemReportSource {
  app?: string | undefined;
  version?: string | undefined;
  build?: string | undefined;
  /** The server's version when it differs from the page's. */
  serverVersion?: string | undefined;
  /** The page as the router has it. */
  page?: { path: string; query?: Record<string, unknown> | undefined; title?: string | undefined } | undefined;
  /** Query keys that may appear in the report; all others are dropped (free text and tokens live in query values). */
  allowedQueryKeys?: readonly string[] | undefined;
  user?: { id?: string | undefined; name?: string | undefined; role?: string | undefined; email?: string | undefined } | undefined;
  /** Recent errors, newest last; each is a tick box in the dialog. */
  errors?: readonly ProblemReportError[] | undefined;
  environment?: ProblemReportEnvironment | undefined;
}

/** One line of the report: a `key` for the tick box, a `label` and the redacted `value`. */
export interface ProblemReportField {
  key: string;
  label: string;
  value: string;
}

/** What the user chose; `omit` holds the keys of the fields they unticked. */
export interface ProblemReportChoices {
  omit?: readonly string[] | undefined;
  /** Indexes into `source.errors` that are ticked; default: the errors with `ticked: true`. */
  errors?: readonly number[] | undefined;
  happened?: string | undefined;
  expected?: string | undefined;
}

/** The finished report, the object the app's `submit` gets. */
export interface ProblemReport {
  happened: string;
  expected: string;
  fields: ProblemReportField[];
  errors: { message: string; at?: string }[];
  /** The whole report as plain text (what "Copy as text" copies and an issue body holds). */
  text: string;
}

type FullEnvironment = { [K in keyof Required<ProblemReportEnvironment>]: NonNullable<ProblemReportEnvironment[K]> };

/** What this browser reports about itself (empty strings outside a browser). */
function detectEnvironment(): FullEnvironment {
  const hasWindow = typeof window !== "undefined";
  const nav: Navigator | undefined = typeof navigator === "undefined" ? undefined : navigator;
  const media = (query: string): boolean => hasWindow && typeof window.matchMedia === "function" && window.matchMedia(query).matches;
  const data = (nav as (Navigator & { userAgentData?: { brands?: readonly { brand: string; version: string }[] } }) | undefined)?.userAgentData;
  return {
    userAgent: nav?.userAgent ?? "",
    brands: data?.brands?.map((entry) => `${entry.brand} ${entry.version}`) ?? [],
    viewport: hasWindow ? `${window.innerWidth}x${window.innerHeight}` : "",
    zoom: hasWindow ? `${Math.round(window.devicePixelRatio * 100)}%` : "",
    language: nav?.language ?? "",
    timeZone: typeof Intl === "undefined" ? "" : Intl.DateTimeFormat().resolvedOptions().timeZone,
    colorScheme: media("(prefers-color-scheme: dark)") ? "dark" : "light",
    reducedMotion: media("(prefers-reduced-motion: reduce)") ? "reduce" : "no preference",
    now: new Date(),
  };
}

function readEnvironment(given: ProblemReportEnvironment = {}): FullEnvironment {
  const found = detectEnvironment();
  return {
    userAgent: given.userAgent ?? found.userAgent,
    brands: given.brands ?? found.brands,
    viewport: given.viewport ?? found.viewport,
    zoom: given.zoom ?? found.zoom,
    language: given.language ?? found.language,
    timeZone: given.timeZone ?? found.timeZone,
    colorScheme: given.colorScheme ?? found.colorScheme,
    reducedMotion: given.reducedMotion ?? found.reducedMotion,
    now: given.now ?? found.now,
  };
}

/** The page as a stored location writes it: the path plus the allow-listed query keys, sorted. */
function pageLocation(page: NonNullable<ProblemReportSource["page"]>, allowed: readonly string[]): string {
  const params = new URLSearchParams();
  for (const key of [...allowed].sort()) {
    const value = page.query?.[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") params.set(key, String(value));
  }
  const query = params.toString();
  // A path never carries its own query or fragment into the report: they are not on the allow-list.
  const path = page.path.split(/[?#]/u)[0] ?? "";
  return query === "" ? path : `${path}?${query}`;
}

/** Every field the report can carry, in order, values redacted; a field without a value is left out. */
export function problemReportFields(source: ProblemReportSource): ProblemReportField[] {
  const env = readEnvironment(source.environment);
  const raw: [string, string, string | undefined][] = [
    ["app", "App", source.app],
    ["version", "Version", source.version],
    ["build", "Build", source.build],
    ["serverVersion", "Server version", source.serverVersion],
    ["page", "Page", source.page === undefined ? undefined : pageLocation(source.page, source.allowedQueryKeys ?? [])],
    ["pageTitle", "Page title", source.page?.title],
    ["userId", "User id", source.user?.id],
    ["userName", "User name", source.user?.name],
    ["userRole", "User role", source.user?.role],
    // Only when the app passes one: the library never reads an address from anywhere else.
    ["userEmail", "User email", source.user?.email],
    ["browser", "Browser", [env.userAgent, ...(env.brands.length > 0 ? [`(${env.brands.join(", ")})`] : [])].join(" ").trim()],
    ["viewport", "Viewport", env.viewport === "" ? undefined : `${env.viewport} at ${env.zoom} zoom`],
    ["language", "Language", env.language],
    ["timeZone", "Time zone", env.timeZone],
    ["colorScheme", "Colour scheme", env.colorScheme],
    ["reducedMotion", "Reduced motion", env.reducedMotion],
    ["time", "Time", `${env.now.toISOString()} UTC`],
  ];
  return raw
    .filter((entry): entry is [string, string, string] => entry[2] !== undefined && entry[2] !== "")
    .map(([key, label, value]) => ({ key, label, value: redactSecrets(value) }));
}

/** Indexes of the errors that start ticked. */
export function tickedErrors(source: ProblemReportSource): number[] {
  return (source.errors ?? []).flatMap((error, index) => (error.ticked === true ? [index] : []));
}

/** Builds the report from the source and the user's choices: unticked fields and errors are left out, text redacted. */
export function buildProblemReport(source: ProblemReportSource, choices: ProblemReportChoices = {}): ProblemReport {
  const omit = new Set(choices.omit ?? []);
  const fields = problemReportFields(source).filter((field) => !omit.has(field.key));
  const picked = new Set(choices.errors ?? tickedErrors(source));
  const errors = (source.errors ?? []).flatMap((error, index) =>
    picked.has(index) ? [{ message: redactSecrets(error.message), ...(error.at === undefined ? {} : { at: new Date(error.at).toISOString() }) }] : [],
  );
  const happened = redactSecrets((choices.happened ?? "").trim());
  const expected = redactSecrets((choices.expected ?? "").trim());
  const lines: string[] = [];
  lines.push("What happened:", happened === "" ? "(not described)" : happened, "");
  if (expected !== "") lines.push("What I expected:", expected, "");
  if (fields.length > 0) lines.push("Details:", ...fields.map((field) => `- ${field.label}: ${field.value}`), "");
  if (errors.length > 0) lines.push("Recent errors:", ...errors.map((error) => `- ${error.at === undefined ? "" : `${error.at} `}${error.message}`), "");
  return { happened, expected, fields, errors, text: lines.join("\n").trimEnd() };
}

export interface IssueLink {
  url: string;
  /** True when the text did not fit and was cut. */
  cut: boolean;
}

/** The note that ends a cut body. */
export const CUT_NOTE = "\n\n[cut: the report was too long for a link; paste the copied text instead]";

/**
 * `issueUrl` with `title` and `body` query parameters (GitHub's new-issue form). When the whole link is longer than
 * `maxLength` (default 6000 characters: browsers and servers refuse longer ones) the body is cut and ends with a note.
 */
export function issueLink(issueUrl: string, content: { title: string; body: string }, maxLength = 6000): IssueLink {
  const { title, body } = content;
  const build = (text: string): string => {
    const url = new URL(issueUrl);
    url.searchParams.set("title", title);
    url.searchParams.set("body", text);
    return url.toString();
  };
  const whole = build(body);
  if (whole.length <= maxLength) return { url: whole, cut: false };
  let low = 0;
  let high = body.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (build(body.slice(0, middle) + CUT_NOTE).length <= maxLength) low = middle;
    else high = middle - 1;
  }
  // Never end on the first half of a surrogate pair.
  const last = body.charCodeAt(low - 1);
  if (last >= 0xd800 && last <= 0xdbff) low -= 1;
  return { url: build(body.slice(0, low) + CUT_NOTE), cut: true };
}

/**
 * The newest `max` (default 5) error lines of a toast history (`useToasts().history`, newest last) as the report's
 * "Recent errors", oldest first; other kinds are skipped. Pass the result as `source.errors`.
 */
export function toastErrors(history: readonly Pick<ToastRecord, "kind" | "message" | "at">[], max = 5): ProblemReportError[] {
  const errors = history.filter((record) => record.kind === "error").map(({ message, at }) => ({ message, at }));
  return max <= 0 ? [] : errors.slice(-max);
}

/** True when the app can take a report (a `submit` callback or an `issueUrl`): show the "Report a problem" entry only then. */
export function problemReportAvailable(options: { submit?: unknown; issueUrl?: string | undefined }): boolean {
  return typeof options.submit === "function" || (options.issueUrl !== undefined && options.issueUrl !== "");
}
