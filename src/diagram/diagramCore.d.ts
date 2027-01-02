import type { DiagramText } from "../partsText";

export interface DiagramHandle {
  /** The enhanced picture. */
  svg: SVGSVGElement;
  /** Pin the box with this id (`null` lets go). Sends `ui-diagram-select` when the pin changes. */
  select: (id: string | null) => void;
  /** Remove the controls and listeners and put the markup back. */
  destroy: () => void;
}

export function mountDiagram(host: HTMLElement, options?: { lang?: string | undefined; text?: Partial<DiagramText> | undefined }): DiagramHandle | null;
