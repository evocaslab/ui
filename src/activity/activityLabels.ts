/** Every string `UiActivityLog` shows. `{n}` is a count or a message; pass a partial set to translate. */
export interface ActivityLogLabels {
  /** Accessible name of the log's region. */
  region: string;
  /** Legend of the level filter. */
  filterLegend: string;
  filterAll: string;
  filterErrors: string;
  filterWarnings: string;
  /** Info and success entries. */
  filterInfo: string;
  levelInfo: string;
  levelSuccess: string;
  levelWarning: string;
  levelError: string;
  /** Summary of the technical detail disclosure. */
  details: string;
  /** Accessible name of an open error's dismiss button; `{n}` is the message. */
  dismiss: string;
  dismissAll: string;
  copy: string;
  /** Said (politely) after Copy log worked. */
  copied: string;
  /** Said (politely) when the browser refused the copy. */
  copyFailed: string;
  clear: string;
  /** The log has no entries. */
  empty: string;
  /** The filter hides every entry. */
  noMatch: string;
}

export const DEFAULT_ACTIVITY_LABELS: Readonly<ActivityLogLabels> = Object.freeze({
  region: "Activity",
  filterLegend: "Show",
  filterAll: "All ({n})",
  filterErrors: "Errors ({n})",
  filterWarnings: "Warnings ({n})",
  filterInfo: "Info ({n})",
  levelInfo: "Info",
  levelSuccess: "Success",
  levelWarning: "Warning",
  levelError: "Error",
  details: "Details",
  dismiss: "Dismiss: {n}",
  dismissAll: "Dismiss all errors",
  copy: "Copy log",
  copied: "Copied",
  copyFailed: "Could not copy",
  clear: "Clear",
  empty: "Nothing has happened yet.",
  noMatch: "No entries match the filter.",
});
