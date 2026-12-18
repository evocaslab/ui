import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { UiLinkChip, brandIcons } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe, vuetify } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const mount = (props: Record<string, unknown>) =>
  mountAttached(UiLinkChip, { props, global: { plugins: [vuetify()] } });

describe("UiLinkChip", () => {
  it("opens in a new tab with noopener noreferrer and turns a javascript address into #", () => {
    const link = mount({ href: "https://example.com/x" }).get("a");
    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toBe("noopener noreferrer");
    expect(link.attributes("href")).toBe("https://example.com/x");
    cleanup();
    expect(mount({ href: "javascript:alert(1)" }).get("a").attributes("href")).toBe("#");
  });

  it("shows the address without its scheme and names the link with the new-tab notice", () => {
    const chip = mount({ href: "https://github.com/evocaslab/ui/", label: "Source", brand: "github" });
    expect(chip.get(".ui-link-chip__address").text()).toBe("github.com/evocaslab/ui");
    expect(chip.get(".ui-link-chip__label").text()).toBe("Source");
    expect(chip.get("a").text()).toContain("opens in a new tab");
    cleanup();
    expect(mount({ href: "mailto:hello@example.com" }).get(".ui-link-chip__address").text()).toBe("hello@example.com");
  });

  it("draws a brand icon as a decorative svg, and every shipped icon names its simple-icons version", () => {
    const chip = mount({ href: "https://t.me/x", brand: "telegram" });
    expect(chip.get(".ui-link-chip__icon").attributes("aria-hidden")).toBe("true");
    expect(chip.get("svg path").attributes("d")).toBe(brandIcons.telegram.path);
    for (const [name, icon] of Object.entries(brandIcons)) {
      expect(icon.source, name).toMatch(/^simple-icons@\d+\.\d+\.\d+$/);
      expect(icon.hex, name).toMatch(/^[0-9A-F]{6}$/);
      expect(icon.path.length, name).toBeGreaterThan(40);
    }
  });

  it("passes axe, is at least 44 px and breaks a long address", async () => {
    const chip = mount({ href: "https://example.com/a-very-long-address", label: "Site", brand: "gitlab" });
    expect((await runAxe(chip.element)).violations).toEqual([]);
    const css = readFileSync(resolve(process.cwd(), "src/linkChip.css"), "utf8");
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("overflow-wrap: anywhere");
  });
});
