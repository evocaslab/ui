// "Fit to screen": the plot height that makes the whole chart frame (title, toolbar, plot) fit the window.
// Pure arithmetic, no DOM, so it is unit-tested; UiChartFrame.vue measures the window and its own chrome and calls it.
// Lifted from a consumer app's charts.

/** The plot height when fit is off and the frame is given no `height`. */
export const CHART_DEFAULT_HEIGHT = 320;
/** Never shorter than this, even on a short window (the page scrolls instead). */
export const CHART_FIT_MIN_HEIGHT = 200;
/** Never taller than this share of the width, so a tall window does not stretch the plot into a column. */
export const CHART_FIT_MAX_ASPECT = 0.75;
/** Room kept below the frame (page padding, a status bar). */
export const CHART_FIT_MARGIN = 24;

/** The plot height for a plot `width` px wide and `available` px of height; the aspect (height / width) stays within bounds. */
export function chartFitHeight(width: number, available: number): number {
  const w = Number.isFinite(width) && width > 0 ? width : 0;
  const top = Math.max(Math.round(w * CHART_FIT_MAX_ASPECT), CHART_FIT_MIN_HEIGHT);
  const a = Number.isFinite(available) ? available : CHART_DEFAULT_HEIGHT;
  return Math.round(Math.min(Math.max(a, CHART_FIT_MIN_HEIGHT), top));
}

/** What `chartPlotHeight` needs: all sizes in px; `height` is the plot height while fit is off (default 320). */
export interface ChartPlotSize {
  fit: boolean;
  width: number;
  windowHeight: number;
  chrome: number;
  height?: number;
}

/**
 * The plot height to draw. Off: the fixed `height` (default 320). On: the window height minus the frame's own chrome
 * (its height without the plot) and a margin, kept inside the aspect bounds.
 */
export function chartPlotHeight({ fit, width, windowHeight, chrome, height = CHART_DEFAULT_HEIGHT }: ChartPlotSize): number {
  if (!fit) return Number.isFinite(height) && height > 0 ? height : CHART_DEFAULT_HEIGHT;
  const c = Number.isFinite(chrome) && chrome > 0 ? chrome : 0;
  return chartFitHeight(width, windowHeight - c - CHART_FIT_MARGIN);
}
