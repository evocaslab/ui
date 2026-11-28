/** One label/value row of `UiDetailsDialog`. `chips` wins over `value`; `href` makes the value a link. */
export interface DetailRow {
  label: string;
  value?: string | undefined;
  chips?: readonly string[] | undefined;
  href?: string | undefined;
}

/** A titled group of rows. `key` is unique per dialog (it names the section's `data-testid`). */
export interface DetailSection {
  key: string;
  title: string;
  icon?: string | undefined;
  rows: readonly DetailRow[];
}
