export declare const PANEL_KEY: string;
export declare const APPEARANCE_KEY: string;
export declare function parseContrast(raw: unknown): "default" | "strong" | "system" | undefined;
export declare function resolveContrast(contrast: "default" | "strong" | "system", prefersMore: boolean): "default" | "strong";
export declare function readStored(
  storage: Pick<Storage, "getItem"> | undefined,
  key: string,
  suffix: string,
): { key: string; value: Record<string, unknown> } | undefined;
export declare function paintAppearance(
  root: HTMLElement | null,
  stored: unknown,
): {
  font: "default" | "system" | "sans" | "serif" | "mono";
  fontSize: number;
  motion: "reduce" | "system";
  customContextMenus: boolean;
  screenReaderMode: boolean;
};
export declare function paintStored(
  root: HTMLElement,
  storage: Pick<Storage, "getItem"> | undefined,
  options: { key: string; modeKey: string; dark: boolean; strong: boolean; all?: boolean },
): { mode: "light" | "dark" | "system"; contrast: "default" | "strong" | "system"; fontSize: number; motion: "reduce" | "system"; vars: string[] };
