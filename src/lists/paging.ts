/** Page arithmetic shared by every paged list (pages count from 1). */

/** Rows to skip so the list starts at `page` when each page shows `size` rows. */
export function pageOffset(page: number, size: number): number {
  return (page - 1) * size
}

/** How many pages `total` rows fill at `size` rows each; an empty list still has page 1. */
export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size))
}
