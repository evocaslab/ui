/** One problem found in a row of the file to import. */
export interface ImportRowError {
  /** The row's number as the person sees it in the file (the app decides whether the header is row 1). */
  row: number;
  message: string;
}

/** What `UiImportDialog`'s `check` callback returns: the number of rows read and the problems found; none means clean. */
export interface ImportCheck {
  rows: number;
  errors: readonly ImportRowError[];
}
