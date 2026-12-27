import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import UiTextRow from "../src/UiTextRow.vue";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

describe("UiTextRow", () => {
  it("shows the text, then the actions in their own group", async () => {
    const row = mountAttached(UiTextRow, { slots: { default: "Invitation for a new member", actions: "<button type='button'>Withdraw</button>" } });
    expect(row.text()).toBe("Invitation for a new memberWithdraw");
    expect(row.get(".ui-text-row__actions button").text()).toBe("Withdraw");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("renders no actions group without actions", () => {
    const row = mountAttached(UiTextRow, { slots: { default: "Nothing to do" } });
    expect(row.find(".ui-text-row__actions").exists()).toBe(false);
  });

  it("wraps and keeps room for the text", () => {
    const css = readFileSync(resolve(process.cwd(), "src/pages/pages.css"), "utf8");
    expect(css).toMatch(/\.ui-text-row \{[^}]*flex-wrap: wrap/);
    expect(css).toMatch(/\.ui-text-row__text \{[^}]*flex: 1 1 16rem[^}]*min-width: 0/);
  });
});
