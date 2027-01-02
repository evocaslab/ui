import type { BrowserContext, Page } from "@playwright/test";

export type WalkKind = "low-contrast" | "side-scroll" | "cut" | "double-scroll" | "covered" | "overlap" | "small-target" | "jump" | "hidden-focus" | "repainted" | "not-switched";
export type WalkTheme = "light" | "dark";
export type WalkRows = "empty" | "one" | "many";

/** What the page is opened as. */
export interface WalkState {
  path: string;
  width: number;
  theme: WalkTheme;
  language: string;
  rows: WalkRows;
}

export interface WalkOptions {
  /** Paths to open; `rows` on a page without a list saves the loads that would show the same. */
  pages: readonly (string | { path: string; rows?: readonly WalkRows[] })[];
  /** Before each load: answer the app's requests with `state.rows` rows and store `state.language`. Each load gets its own `page`. */
  setUp: (page: Page, state: WalkState) => Promise<void>;
  /** After each load: wait for what shows that the page is there (its heading). */
  ready?: (page: Page, state: WalkState) => Promise<void>;
  /** Switches the open page's theme; by default the browser's colour scheme, for an app that follows it. */
  setTheme?: (page: Page, theme: WalkTheme) => Promise<void>;
  /** By default 360, 768 and 1280. */
  widths?: readonly number[];
  /** By default light and dark. */
  themes?: readonly WalkTheme[];
  /** By default `en` and `uk`. */
  languages?: readonly string[];
  /** By default all three. */
  rows?: readonly WalkRows[];
  /** What is meant to be so: the element, or a box around it, by CSS selector. An empty reason throws. */
  allow?: readonly { kind: WalkKind; selector: string; reason: string }[];
}

export interface WalkFinding {
  kind: WalkKind;
  page: string;
  /** Tag, id, first classes and a little text. */
  element: string;
  /** The path of tags and classes to it. */
  place: string;
  detail: string;
  /** How many elements of the same place have it (rows of a list), the most in one state. */
  count: number;
  /** The widths, themes, languages and rows it was seen in, or "everywhere". */
  where: string;
}

/** Opens every page in every state and returns what is wrong; an empty list is a clean app. Findings of one place are one entry. */
export function walkPages(context: BrowserContext, options: WalkOptions): Promise<WalkFinding[]>;

/** One line per finding: `expect(walkLines(findings)).toEqual([])`. */
export function walkLines(findings: readonly WalkFinding[]): string[];
