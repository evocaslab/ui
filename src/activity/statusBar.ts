/** How a status bar item is doing; each tone has its own icon shape, not only a colour. */
export type StatusTone = "neutral" | "busy" | "ok" | "warning" | "error";

/** One "label: value" pair of `UiStatusBar`. */
export interface StatusBarItem {
  id: string;
  label: string;
  value: string;
  /** Default "neutral". */
  tone?: StatusTone;
}
