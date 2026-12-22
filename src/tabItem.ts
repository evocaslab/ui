export interface UiTabItem {
  id: string;
  label: string;
  /** An MDI path. */
  icon?: string;
  /** A short mark beside the label, such as a count or "recommended". */
  badge?: string;
  /** What a screen reader hears for `badge` instead of the bare mark. */
  badgeLabel?: string;
  /** Optional tooltip shown when hovering the tab. */
  title?: string;
}
