import { enableAutoUnmount, flushPromises, mount as mountVue } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";
import PageFormFixture from "./fixtures/PageFormFixture.vue";

enableAutoUnmount(afterEach);
afterEach(cleanup);

const clean = async (): Promise<unknown[]> => (await axe.run(document.body, axeOptions)).violations;
// Mounted here, not with `mountAttached`, so `setProps` knows the fixture's props.
const mount = (props: Record<string, unknown> = {}) => mountVue(PageFormFixture, { attachTo: document.body, props: { slots: ["discard"], ...props } });
const button = (page: ReturnType<typeof mount>, text: string) => page.findAll("button").find((found) => found.text() === text);
const nameInput = (page: ReturnType<typeof mount>) => page.get<HTMLInputElement>("input[name=name]");
async function send(page: ReturnType<typeof mount>): Promise<void> {
  await page.get("form").trigger("submit");
  await flushPromises();
}

describe("UiPageForm actions", () => {
  it("has Save and Cancel by itself", async () => {
    const page = mount({ initial: "North" });
    await flushPromises();
    expect(button(page, "Save")?.attributes("type")).toBe("submit");
    await button(page, "Cancel")?.trigger("click");
    expect(page.emitted("cancel")).toHaveLength(1);
    await send(page);
    expect(page.emitted("submit")).toHaveLength(1);
    expect(await clean()).toEqual([]);
  });

  it("takes other labels", () => {
    const page = mount({ saveLabel: "Create account", cancelLabel: "Back" });
    expect(button(page, "Create account")?.attributes("type")).toBe("submit");
    expect(button(page, "Back")).toBeDefined();
  });

  it("drops Cancel with noCancel", () => {
    expect(button(mount({ noCancel: true }), "Cancel")).toBeUndefined();
  });

  it.each([
    ["save", ".my-save", "Save"],
    ["cancel", ".my-cancel", "Cancel"],
    ["actions-bar", ".my-bar", "Save"],
  ])("replaces %s by its slot", (slot, mine, standard) => {
    const page = mount({ slots: [slot] });
    expect(page.find(mine).exists()).toBe(true);
    expect(button(page, standard)).toBeUndefined();
  });

  it("gives the cancel slot the same cancel", async () => {
    const page = mount({ slots: ["cancel"] });
    await page.get(".my-cancel").trigger("click");
    expect(page.emitted("cancel")).toHaveLength(1);
  });

  it("shows busy: fields off, Saving, and no second submit", async () => {
    const page = mount({ initial: "North", busy: true });
    await flushPromises();
    expect(page.get("form").attributes("aria-busy")).toBe("true");
    expect(page.get("fieldset").attributes("disabled")).toBeDefined();
    expect(button(page, "Saving")?.attributes("disabled")).toBeDefined();
    await send(page);
    expect(page.emitted("submit")).toBeUndefined();
    expect(await clean()).toEqual([]);
  });

  it("shows the save error as an alert", async () => {
    const page = mount({ saveError: "The server refused the change." });
    await flushPromises();
    expect(page.get("[role=alert]").text()).toContain("The server refused the change.");
    expect(await clean()).toEqual([]);
  });
});

describe("UiPageForm and invalid fields", () => {
  it("runs the fields' rules on submit, focuses the first invalid one and does not emit", async () => {
    const page = mount();
    await flushPromises();
    await send(page);
    expect(page.emitted("submit")).toBeUndefined();
    expect(page.text()).toContain("Name is required");
    expect(document.activeElement).toBe(nameInput(page).element);
  });

  it("does the same inside a Vuetify app", async () => {
    const page = mountAttached(PageFormFixture, { props: {}, global: { plugins: [vuetify()] } });
    await flushPromises();
    await page.get("form").trigger("submit");
    await flushPromises();
    expect(page.emitted("submit")).toBeUndefined();
    expect(document.activeElement).toBe(page.get("input[name=name]").element);
  });

  it("focuses the field the app marks when the save ends", async () => {
    const page = mount({ initial: "North", busy: true });
    await flushPromises();
    await page.setProps({ busy: false, nameError: "Already taken" });
    await flushPromises();
    expect(document.activeElement).toBe(nameInput(page).element);
  });
});

describe("UiPageForm unsaved changes", () => {
  const beforeUnload = (): boolean => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  async function typed(props: Record<string, unknown> = {}): Promise<ReturnType<typeof mount>> {
    const page = mount({ guarded: true, initial: "North", ...props });
    await flushPromises();
    await nameInput(page).setValue("South");
    await flushPromises();
    return page;
  }

  it("is off without model", async () => {
    const page = mount({ initial: "North" });
    await nameInput(page).setValue("South");
    expect(beforeUnload()).toBe(false);
    expect(page.text()).not.toContain("Unsaved changes");
  });

  it("says Unsaved changes and guards a tab close", async () => {
    const page = await typed();
    expect(page.text()).toContain("Unsaved changes");
    expect(beforeUnload()).toBe(true);
    expect(await clean()).toEqual([]);
  });

  it("asks before Cancel, and emits it only on discard", async () => {
    const page = await typed();
    await button(page, "Cancel")?.trigger("click");
    expect(page.emitted("cancel")).toBeUndefined();
    await page.get(".my-stay").trigger("click");
    expect(page.find(".my-discard").exists()).toBe(false);
    await button(page, "Cancel")?.trigger("click");
    await page.get(".my-leave").trigger("click");
    expect(page.emitted("cancel")).toHaveLength(1);
    expect(beforeUnload()).toBe(false);
  });

  it("is clean after a save that ends without an error", async () => {
    const page = await typed();
    await page.setProps({ busy: true });
    await page.setProps({ busy: false });
    await flushPromises();
    expect(beforeUnload()).toBe(false);
  });

  it("stays unsaved after a save that fails", async () => {
    const page = await typed();
    await page.setProps({ busy: true });
    await page.setProps({ busy: false, saveError: "No" });
    await flushPromises();
    expect(beforeUnload()).toBe(true);
  });

  it("is clean after saved()", async () => {
    const page = await typed();
    (page.vm as unknown as { form: { saved: () => void } }).form.saved(); // reason: defineExpose is not on the mounted type
    await nextTick();
    expect(beforeUnload()).toBe(false);
  });
});
