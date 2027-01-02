import type { ESLint, Linter } from "eslint";

export interface LookOptions {
  /** `vue-eslint-parser`, the one the app's ESLint already uses. */
  vueParser: Linter.Parser;
  /** Text of the app's token stylesheet (or of the `.vue` file that holds it): colour findings name its colours, spacing repairs use its steps. */
  tokens?: string;
  /** True when the app imports `@evocaslab/ui/spacing.css`: repairs then leave out the fallback value. */
  spacingImported?: boolean;
  /** The app's Vuetify major, 4 unless said: on 3 the old text classes exist and are not reported. */
  vuetify?: 3 | 4;
  /** More glob patterns to leave out. */
  ignores?: string[];
}

/** The flat config of all look rules, for its own ESLint run (docs/look-lint.md). */
export function lookConfig(options: LookOptions): Linter.Config[];
/** The rules alone, for a config of your own. */
export const plugin: ESLint.Plugin;
/** Lets ESLint read a stylesheet: an empty program that keeps its text. */
export const cssParser: Linter.Parser;
/** The colours a token stylesheet names once: `{ "#1f2937": "--ink" }`. */
export function coloursFrom(css: string): Record<string, string>;
/** The spacing steps a token stylesheet names, in px: `[["--space-2", 8]]`; empty with fewer than three. */
export function stepsFrom(css: string): [name: string, px: number][];
/** Runtime export names of `@evocaslab/ui`, read from `src/index.ts`. */
export function kitExports(): string[];
