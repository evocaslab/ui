// Shared light/dark scrollbar tokens, base CSS, and inner scroll container containment/gutter rules.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");

describe("shared scrollbar styling", () => {
  const scrollbarCss = read("src/scrollbar.css");

  it("is exported by package.json and imported by theme.css and appShell.css", () => {
    const pkg = JSON.parse(read("package.json")) as { exports: Record<string, unknown> };
    expect(pkg.exports["./scrollbar.css"]).toBe("./src/scrollbar.css");
    expect(read("src/theme/theme.css")).toContain('@import "../scrollbar.css";');
    expect(read("src/shell/appShell.css")).toContain('@import "../scrollbar.css";');
  });

  it("defines scrollbar tokens and syncs color-scheme with data-theme only", () => {
    expect(scrollbarCss).toContain("--ui-scroll-thumb:");
    expect(scrollbarCss).toContain("--ui-scroll-thumb-hover:");
    expect(scrollbarCss).toContain("--ui-scroll-track:");
    expect(scrollbarCss).toMatch(/:where\(\[data-theme="light"\]\)\s*\{\s*color-scheme:\s*light;/u);
    expect(scrollbarCss).toMatch(/:where\(\[data-theme="dark"\]\)\s*\{\s*color-scheme:\s*dark;/u);
    // A page without data-theme keeps the scheme it declares itself.
    expect(scrollbarCss.match(/color-scheme:/gu)).toHaveLength(2);
  });

  it("sets the standard properties only where ::-webkit-scrollbar is missing, or Chromium drops the pill", () => {
    const guarded = /@supports not selector\(::-webkit-scrollbar\)\s*\{\s*\*\s*\{([^}]*)\}/u.exec(scrollbarCss)?.[1] ?? "";
    expect(guarded).toContain("scrollbar-color:");
    expect(scrollbarCss.match(/scrollbar-(?:color|width):/gu)).toHaveLength(2);
  });

  it("keeps the system scrollbar in forced colours", () => {
    expect(scrollbarCss).toMatch(/@media\s*\(forced-colors:\s*none\)\s*\{[\s\S]*::-webkit-scrollbar-thumb/u);
  });

  it("styles standard and webkit scrollbars as a 10px pill without arrow buttons and with hover/active contrast", () => {
    expect(scrollbarCss).toContain("scrollbar-width: thin;");
    expect(scrollbarCss).toContain("scrollbar-color: var(--ui-scroll-thumb) var(--ui-scroll-track);");
    expect(scrollbarCss).toMatch(/::-webkit-scrollbar\s*\{[^}]*width:\s*10px;[^}]*height:\s*10px;/u);
    expect(scrollbarCss).toMatch(/::-webkit-scrollbar-button\s*\{[^}]*display:\s*none;/u);
    expect(scrollbarCss).toMatch(/::-webkit-scrollbar-thumb\s*\{[^}]*background-color:\s*var\(--ui-scroll-thumb\);[^}]*border-radius:\s*999px;/u);
    expect(scrollbarCss).toMatch(/::-webkit-scrollbar-thumb:hover,\s*::-webkit-scrollbar-thumb:active\s*\{[^}]*background-color:\s*var\(--ui-scroll-thumb-hover\);/u);
    expect(scrollbarCss).toMatch(/::-webkit-scrollbar-track[\s\S]*?background:\s*var\(--ui-scroll-track\);/u);
  });

  it("provides .ui-scroll and .ui-scroll--stable helpers", () => {
    expect(scrollbarCss).toMatch(/\.ui-scroll\s*\{[^}]*overscroll-behavior:\s*contain;/u);
    expect(scrollbarCss).toMatch(/\.ui-scroll--stable\s*\{[^}]*overscroll-behavior:\s*contain;[^}]*scrollbar-gutter:\s*stable;/u);
  });

  it("applies overscroll-behavior: contain and scrollbar-gutter: stable to inner scroll containers", () => {
    const appShellCss = read("src/shell/appShell.css");
    expect(appShellCss).toMatch(/\.ui-shell__rail-body\s*\{[^}]*overscroll-behavior:\s*contain;[^}]*scrollbar-gutter:\s*stable;/u);

    const navCss = read("src/nav/nav.css");
    expect(navCss).toMatch(/\.ui-nav-drawer__panel\s*\{[^}]*overscroll-behavior:\s*contain;[^}]*scrollbar-gutter:\s*stable;/u);

    const shellCss = read("src/shell/shell.css");
    expect(shellCss).toMatch(/\.ui-usermenu__panel\s*\{[^}]*overscroll-behavior:\s*contain;/u);
    expect(shellCss).toMatch(/\.ui-usermenu__permissions\s*\{[^}]*overscroll-behavior:\s*contain;/u);
    expect(shellCss).toMatch(/\.ui-toast-history__list\s*\{[^}]*overscroll-behavior:\s*contain;/u);
    expect(shellCss).toMatch(/\.ui-palette__list\s*\{[^}]*overscroll-behavior:\s*contain;[^}]*scrollbar-gutter:\s*stable;/u);

    expect(read("src/theme/theme.css")).toMatch(/\.ui-choice__list\s*\{[^}]*overscroll-behavior:\s*contain;/u);
    expect(read("src/dialog.css")).toMatch(/\.ui-dialog\s+\.v-card\s*>\s*\.v-card-text[\s\S]*?overscroll-behavior:\s*contain;[\s\S]*?scrollbar-gutter:\s*stable;/u);
    expect(read("src/nativeConfirm.css")).toMatch(/\.ui-nconfirm\s*\{[^}]*overscroll-behavior:\s*contain;/u);

    const listsCss = read("src/lists/lists.css");
    expect(listsCss).toMatch(/\.ui-filters__panel\s*\{[^}]*overscroll-behavior:\s*contain;/u);
    expect(listsCss).toMatch(/\.ui-list__help\s*\{[^}]*overscroll-behavior:\s*contain;/u);
    expect(listsCss).toMatch(/\.ui-list__scroll\s*\{[^}]*overscroll-behavior:\s*contain;/u);
  });

  it("includes scrollbar tokens in static tokens.css", () => {
    const tokensCss = read("src/static/tokens.css");
    expect(tokensCss).toContain("--ui-scroll-thumb:");
    expect(tokensCss).toContain("--ui-scroll-thumb-hover:");
    expect(tokensCss).toContain("--ui-scroll-track:");
  });
});
