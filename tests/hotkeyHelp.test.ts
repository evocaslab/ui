import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { UiHotkeyHelp } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe, vuetify } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const rows = [
  { keys: "J, K", text: "Next or previous" },
  { keys: "?", text: "This list" },
];

function mountHelp() {
  const open = ref(false);
  const host = defineComponent({
    render: () =>
      h("div", { style: "position: relative" }, [
        h("button", { class: "opener", type: "button" }, "Keys"),
        h(UiHotkeyHelp, {
          rows,
          open: open.value,
          "onUpdate:open": (value: boolean) => {
            open.value = value;
          },
        }),
      ]),
  });
  const wrapper = mountAttached(host, { global: { plugins: [vuetify()] } });
  return { wrapper, open };
}

describe("UiHotkeyHelp", () => {
  it("is a named group with a heading and the rows, and passes axe", async () => {
    const { wrapper, open } = mountHelp();
    expect(wrapper.find(".ui-hotkey-help").exists()).toBe(false);
    open.value = true;
    await nextTick();
    const panel = wrapper.get(".ui-hotkey-help");
    expect(panel.attributes("aria-label")).toBe("Keyboard shortcuts");
    expect(panel.get("h2").text()).toBe("Keyboard shortcuts");
    expect(panel.findAll("dt").map((el) => el.text())).toEqual(["J, K", "?"]);
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
  });

  it("moves focus to Close on opening and back on closing, and closes by the button and by Escape", async () => {
    const { wrapper, open } = mountHelp();
    const opener = wrapper.get(".opener").element as HTMLElement;
    opener.focus();
    open.value = true;
    await nextTick();
    await nextTick();
    const close = wrapper.get(".ui-hotkey-help__close");
    expect(document.activeElement).toBe(close.element);
    await close.trigger("click");
    expect(open.value).toBe(false);
    await nextTick();
    expect(document.activeElement).toBe(opener);
    open.value = true;
    await nextTick();
    await nextTick();
    await wrapper.get(".ui-hotkey-help").trigger("keydown", { key: "Escape" });
    expect(open.value).toBe(false);
  });

  it("is at least 44 px at the button and hidden on paper", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const css = readFileSync(resolve(process.cwd(), "src/hotkeyHelp.css"), "utf8");
    expect(css).toContain("min-height: 44px");
    expect(css).toMatch(/@media print \{ \.ui-hotkey-help \{ display: none; \} \}/);
  });
});
