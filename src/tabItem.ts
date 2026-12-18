export interface UiTabItem {
  id: string;
  label: string;
  /** An MDI path. */
  icon?: string;
  /** A short mark beside the label, such as a count or "recommended". */
  badge?: string;
}
