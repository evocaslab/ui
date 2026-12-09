// UiAppShell contentWidth, and the missing-text helper and dev warning.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { missingShellText, UiAppShell, uiShellConfigKey } from "../src";
import { resetShellTextWarnings } from "../src/shell/shellText";
import { cleanup, mountAttached } from "./helpers";

function provide(config: object): { global: { provide: Record<symbol, object> } } {
  return { global: { provide: { [uiShellConfigKey as symbol]: config } } };
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  resetShellTextWarnings();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("UiAppShell contentWidth", () => {
  it("is full by default and adds a modifier class for reading and form", () => {
    const main = (props: Record<string, unknown>) => mountAttached(UiAppShell, { props }).find("main");
    expect(main({}).classes()).toEqual(["ui-shell__main"]);
    expect(main({ contentWidth: "reading" }).classes()).toContain("ui-shell__main--reading");
    expect(main({ contentWidth: "form" }).classes()).toContain("ui-shell__main--form");
  });

  it("limits the column with overridable variables", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/appShell.css"), "utf8");
    expect(css).toContain("max-width: var(--ui-shell-reading-width, 48rem)");
    expect(css).toContain("max-width: var(--ui-shell-form-width, 36rem)");
  });
});

describe("missing shell texts", () => {
  it("missingShellText lists the keys an app has not translated", () => {
    expect(missingShellText({ text: { navMenu: "Меню" } }, ["navMenu", "navOpen"])).toEqual(["navOpen"]);
    expect(missingShellText({}, ["navOpen"])).toEqual(["navOpen"]);
  });

  it("warns once per missing key, only when warnMissing is set", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mountAttached(UiAppShell, { props: {}, ...provide({ text: {} }) });
    expect(warn).not.toHaveBeenCalled();
    mountAttached(UiAppShell, { props: {}, ...provide({ text: {}, warnMissing: true }) });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('shell text "navMenu"'));
    const first = warn.mock.calls.length;
    mountAttached(UiAppShell, { props: {}, ...provide({ text: {}, warnMissing: true }) });
    expect(warn.mock.calls.length).toBe(first);
  });
});
