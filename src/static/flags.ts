/** Decorative flags as plain SVG strings, for a generator that inlines them into static HTML (off by default). */
import { flagDrawing } from "../locale/flags";

/** An `<svg class="ui-lang__flag" aria-hidden>` for an ISO 3166 region ("UA"), or `""` when the lib has no drawing. */
export function flagSvg(region: string | undefined): string {
  const drawing = flagDrawing(region);
  if (drawing === undefined) return "";
  const rects = drawing.rects.map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.fill}"/>`);
  const paths = drawing.paths.map(
    (p) =>
      `<path d="${p.d}" fill="${p.fill ?? "none"}"${p.stroke === undefined ? "" : ` stroke="${p.stroke}" stroke-width="${p.strokeWidth ?? 1}"`}/>`,
  );
  return `<svg class="ui-lang__flag" viewBox="0 0 ${drawing.w} ${drawing.h}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${rects.join("")}${paths.join("")}</svg>`;
}
