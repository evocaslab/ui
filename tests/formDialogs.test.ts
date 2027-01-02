import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { defineComponent, h, nextTick, reactive, ref } from "vue";
import { VDialog, VTextField } from "vuetify/components";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UiAboutDialog, UiAuthCard, UiDetailsDialog, UiFormDialog, useUnsavedGuard, type DetailSection, type UnsavedGuard } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, setProps, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  localStorage.clear();
});
beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});

const global = { plugins: [vuetify()] };
const q = <T extends HTMLElement>(selector: string): T | null => document.body.querySelector<T>(selector);
const esc = (): boolean => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

describe("UiFormDialog error", () => {
  it("scrolls a new error into view, since a long form hides it below the fold", async () => {
    const seen: (string | null)[] = [];
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      seen.push(this.textContent);
    };
    const wrapper = mountAttached(UiFormDialog, { props: { modelValue: true, name: "t-error", title: "Edit", submitLabel: "Save" }, global });
    await flushPromises();
    expect(seen).toEqual([]);
    await setProps(wrapper, { error: "No connection" });
    await flushPromises();
    expect(seen).toEqual([expect.stringContaining("No connection")]);
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });
});

function formHost(props: { busy?: boolean; valid?: boolean; withGuard?: boolean; error?: string } = {}) {
  const submitted = ref(0);
  const open = ref(true);
  const form = reactive({ name: "Ada" });
  const held: { guard: UnsavedGuard | undefined } = { guard: undefined };
  const Host = defineComponent({
    setup() {
      const guard = props.withGuard === true ? useUnsavedGuard(open, () => form) : undefined;
      held.guard = guard;
      return () =>
        h(
          UiFormDialog,
          {
            modelValue: open.value,
            "onUpdate:modelValue": (v: boolean) => (open.value = v),
            name: "t-form",
            title: "Edit profile",
            subtitle: "Ada",
            submitLabel: "Save",
            busy: props.busy ?? false,
            valid: props.valid ?? true,
            error: props.error,
            guard,
            onSubmit: () => (submitted.value += 1),
          },
          () => h("input", { id: "f1", "aria-label": "Name", value: form.name, onInput: (e: Event) => (form.name = (e.target as HTMLInputElement).value) }),
        );
    },
  });
  const wrapper = mountAttached(Host, { global });
  return { wrapper, open, submitted, form, held };
}

describe("UiFormDialog", () => {
  it("shows title, subtitle and the submit hint, and is axe clean at 375 px", async () => {
    window.innerWidth = 375;
    formHost({ error: "Could not save." });
    await flushPromises();
    expect(q("[role=dialog]")).not.toBeNull();
    expect(q("#" + (q("[role=dialog]")?.getAttribute("aria-labelledby") ?? "x"))?.textContent).toContain("Edit profile");
    expect(q("[data-testid=form-dialog]")?.textContent).toContain("Enter or Ctrl+Enter to save");
    expect(q("[data-testid=form-error]")?.getAttribute("role")).toBe("alert");
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("focuses the first field once it has opened", async () => {
    const { wrapper } = formHost();
    await flushPromises();
    expect(document.activeElement).not.toBe(q("#f1"));
    // jsdom runs no transition, so Vuetify's `after-enter` is sent by hand.
    wrapper.findComponent(VDialog).vm.$emit("afterEnter");
    await flushPromises();
    expect(document.activeElement).toBe(q("#f1"));
  });

  // Plain Enter is implicit form submission, which jsdom does not do: e2e/form-dialog-actions.spec.ts presses it.
  it("submits with Ctrl+Enter and the button, but not while busy or invalid", async () => {
    const ok = formHost();
    await flushPromises();
    q("#f1")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
    await flushPromises();
    expect(ok.submitted.value).toBe(1);
    q<HTMLButtonElement>("[data-testid=form-submit]")?.click();
    await flushPromises();
    expect(ok.submitted.value).toBe(2);
    cleanup();

    const busy = formHost({ busy: true });
    await flushPromises();
    q("#f1")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
    await flushPromises();
    expect(busy.submitted.value).toBe(0);
    expect(q<HTMLButtonElement>("[data-testid=form-cancel]")?.disabled).toBe(true);
    cleanup();

    const invalid = formHost({ valid: false });
    await flushPromises();
    q("#f1")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", metaKey: true, bubbles: true }));
    await flushPromises();
    expect(invalid.submitted.value).toBe(0);
    expect(q<HTMLButtonElement>("[data-testid=form-submit]")?.disabled).toBe(true);
  });

  it("closes on Cancel, and with a guard asks first when the form changed (Esc included)", async () => {
    const plain = formHost();
    await flushPromises();
    q<HTMLButtonElement>("[data-testid=form-cancel]")?.click();
    await flushPromises();
    expect(plain.open.value).toBe(false);
    cleanup();

    const guarded = formHost({ withGuard: true });
    await flushPromises();
    expect(q("[data-testid=dialog-unsaved]")).toBeNull();
    const input = q<HTMLInputElement>("#f1");
    if (input === null) throw new Error("no field");
    input.value = "Grace";
    input.dispatchEvent(new Event("input"));
    await nextTick();
    expect(q("[data-testid=dialog-unsaved]")).not.toBeNull();
    esc();
    await flushPromises();
    expect(guarded.open.value).toBe(true);
    expect(q("[data-testid=discard-dialog]")).not.toBeNull();
    q<HTMLButtonElement>("[data-testid=discard-keep]")?.click();
    await flushPromises();
    expect(guarded.open.value).toBe(true);
    q<HTMLButtonElement>("[data-testid=form-cancel]")?.click();
    await flushPromises();
    q<HTMLButtonElement>("[data-testid=discard-confirm]")?.click();
    await flushPromises();
    expect(guarded.open.value).toBe(false);
  });

  it("one Esc on a dirty guarded form keeps the discard question open; a second Esc returns to the form", async () => {
    const guarded = formHost({ withGuard: true });
    await flushPromises();
    const input = q<HTMLInputElement>("#f1");
    if (input === null) throw new Error("no field");
    input.value = "Grace";
    input.dispatchEvent(new Event("input"));
    await nextTick();
    // A browser runs microtasks between the listeners of one keydown, so the question's own listener sees the same
    // event after the stack put it on top. jsdom does not, so the test hands the same event to the listeners again
    // after a flush: the question must treat it as already handled and stay open.
    const press = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(press);
    await flushPromises();
    expect(guarded.held.guard?.confirming.value).toBe(true);
    document.dispatchEvent(press);
    await flushPromises();
    expect(guarded.held.guard?.confirming.value).toBe(true);
    expect(guarded.open.value).toBe(true);
    esc();
    await flushPromises();
    expect(guarded.held.guard?.confirming.value).toBe(false);
    expect(guarded.open.value).toBe(true);
    expect(guarded.form.name).toBe("Grace");
  });

  it("a submit with errors focuses the first field in error and emits no submit", async () => {
    const submitted = ref(0);
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(UiFormDialog, { modelValue: true, name: "t-errors", title: "Edit", submitLabel: "Save", onSubmit: () => (submitted.value += 1) }, () => ruleFields()),
      }),
      { global },
    );
    await flushPromises();
    q<HTMLFormElement>("form")?.requestSubmit();
    await flushPromises();
    expect(document.activeElement).toBe(q("#second"));
    expect(submitted.value).toBe(0);
  });
});

/** Two fields with rules: the first passes, the second fails. */
function ruleFields() {
  return [
    h(VTextField, { id: "first", label: "First", modelValue: "ok", rules: [() => true] }),
    h(VTextField, { id: "second", label: "Second", modelValue: "", rules: [(v: string) => v !== "" || "Required"] }),
  ];
}

const sections: DetailSection[] = [
  {
    key: "main",
    title: "Profile",
    icon: "mdi-account-outline",
    rows: [
      { label: "Name", value: "Ada" },
      { label: "Site", value: "example.com", href: "https://example.com" },
      { label: "Page", value: "Docs", href: "/docs" },
      { label: "Roles", chips: ["Editor", "Reviewer"] },
      { label: "Phone" },
    ],
  },
];

describe("UiDetailsDialog", () => {
  it("lets the app render links through the link slot", async () => {
    const Host = defineComponent({
      setup: () => () =>
        h(UiDetailsDialog, { modelValue: true, title: "Ada", sections }, { link: (p: { href: string; label: string }) => h("a", { class: "routed", "data-to": p.href }, p.label) }),
    });
    mountAttached(Host, { global });
    await flushPromises();
    expect(document.querySelectorAll(".routed").length).toBeGreaterThan(0);
  });

  it("renders a javascript: or data: address as plain text, never a link", async () => {
    const bad: DetailSection[] = [
      { key: "bad", title: "Bad", rows: [
        { label: "A", value: "click", href: "javascript:alert(1)" },
        { label: "B", value: "blob", href: "data:text/html,x" },
        { label: "C", value: "mail", href: "mailto:a@example.com" },
      ] },
    ];
    mountAttached(defineComponent({ setup: () => () => h(UiDetailsDialog, { modelValue: true, title: "Ada", sections: bad }) }), { global });
    await flushPromises();
    const links = [...(q("[data-testid=details-bad]")?.querySelectorAll("a") ?? [])];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["mailto:a@example.com"]);
    expect(q("[data-testid=details-bad]")?.textContent).toContain("click");
  });

  it("renders sections, links, chips and the empty text, and Close closes it", async () => {
    const open = ref(true);
    const Host = defineComponent({
      setup: () => () =>
        h(UiDetailsDialog, { modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), title: "Ada", sections }, { extra: () => h("p", { id: "extra" }, "Extra"), actions: () => h("button", { id: "act" }, "Edit") }),
    });
    window.innerWidth = 375;
    mountAttached(Host, { global });
    await flushPromises();
    const section = q("[data-testid=details-main]");
    expect(section?.getAttribute("aria-labelledby")).toBe("ui-details-main");
    expect(section?.querySelectorAll("dt")).toHaveLength(5);
    const links = [...(section?.querySelectorAll("a") ?? [])];
    expect(links[0]?.getAttribute("target")).toBe("_blank");
    expect(links[0]?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(links[1]?.getAttribute("target")).toBeNull();
    expect(section?.querySelectorAll(".v-chip")).toHaveLength(2);
    expect(section?.textContent).toContain("Not set");
    expect(q("#extra")).not.toBeNull();
    expect(q("#act")).not.toBeNull();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    q<HTMLButtonElement>("[data-testid=details-close]")?.click();
    await flushPromises();
    expect(open.value).toBe(false);
  });
});

describe("UiAboutDialog", () => {
  it("shows the versions and a slot, focuses Close and closes with it and with Esc", async () => {
    const open = ref(true);
    const Host = defineComponent({
      setup: () => () =>
        h(
          UiAboutDialog,
          { modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), page: { version: "1.0.0" }, server: { version: "1.1.0" } },
          () => h("p", { id: "licence" }, "MIT"),
        ),
    });
    const wrapper = mountAttached(Host, { global });
    await flushPromises();
    // jsdom runs no transition, so Vuetify's `after-enter` is sent by hand.
    wrapper.findComponent(VDialog).vm.$emit("after-enter");
    await flushPromises();
    expect(q("[data-testid=about-dialog]")?.textContent).toContain("About");
    expect(q(".ui-version")?.textContent).toContain("1.1.0");
    expect(q("#licence")).not.toBeNull();
    expect(document.activeElement).toBe(q("[data-testid=about-close]"));
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    esc();
    await flushPromises();
    expect(open.value).toBe(false);
  });

  it("passes `reportable` to the panel and re-emits its report", async () => {
    const onReport = vi.fn();
    const Host = defineComponent({
      setup: () => () =>
        h(UiAboutDialog, { modelValue: true, brand: { name: "Demo" }, page: { version: "1.0.0" }, reportable: true, onReport }),
    });
    mountAttached(Host, { global });
    await flushPromises();
    q("[data-testid=about-report]")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onReport).toHaveBeenCalledOnce();
  });

  it("passes the `logo` slot to the panel, and keeps the `logoSrc` image without one", async () => {
    const props = { modelValue: true, brand: { name: "Demo" }, logoSrc: "/logo.svg" };
    mountAttached(defineComponent({ setup: () => () => h(UiAboutDialog, props, { logo: () => h("svg", { id: "mark" }) }) }), { global });
    await flushPromises();
    expect(q(".ui-about__logo #mark")).not.toBeNull();
    expect(q("[data-testid=about-logo]")).toBeNull();
    cleanup();
    mountAttached(defineComponent({ setup: () => () => h(UiAboutDialog, props) }), { global });
    await flushPromises();
    expect(q("[data-testid=about-logo]")?.getAttribute("src")).toBe("/logo.svg");
  });
});

describe("UiAuthCard", () => {
  function card(props: Record<string, unknown> = {}) {
    return mountAttached(UiAuthCard, {
      props: { title: "Sign in", icon: "mdi-lock-outline", submitLabel: "Sign in", ...props },
      slots: { default: '<input id="email" aria-label="Email" />', brand: "<b>Logo</b>", actions: "<a href='#r'>Forgot?</a>" },
      global,
    });
  }

  it("has the h1 as the group's name, a role=alert error, the slots and is axe clean", async () => {
    const w = card({ error: "Wrong password." });
    await flushPromises();
    const group = w.get("[data-testid=auth-card]");
    expect(group.attributes("role")).toBe("group");
    expect(w.get("h1").attributes("id")).toBe(group.attributes("aria-labelledby"));
    expect(w.get("[data-testid=auth-error]").attributes("role")).toBe("alert");
    expect(w.text()).toContain("Logo");
    expect(w.text()).toContain("Forgot?");
    expect(w.text()).toContain("Enter or Ctrl+Enter to sign in");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("focuses the first field, submits on Ctrl+Enter and the button, and drops a busy or invalid submit", async () => {
    const w = card();
    await flushPromises();
    expect(document.activeElement).toBe(w.get("#email").element);
    await w.get("#email").trigger("keydown", { key: "Enter", ctrlKey: true });
    expect(w.emitted("submit")).toHaveLength(1);
    await w.get("form").trigger("submit");
    expect(w.emitted("submit")).toHaveLength(2);

    const busy = card({ busy: true });
    await busy.get("#email").trigger("keydown", { key: "Enter", metaKey: true });
    expect(busy.emitted("submit")).toBeUndefined();
    const invalid = card({ valid: false });
    await invalid.get("form").trigger("submit");
    expect(invalid.emitted("submit")).toBeUndefined();
    expect(invalid.get("[data-testid=auth-submit]").attributes("disabled")).toBeDefined();
  });

  it("a submit with errors focuses the first field in error and emits no submit", async () => {
    const w = mountAttached(UiAuthCard, { props: { title: "Sign in", submitLabel: "Sign in" }, slots: { default: () => ruleFields() }, global });
    await flushPromises();
    await w.get("form").trigger("submit");
    await flushPromises();
    expect(document.activeElement).toBe(w.get("#second").element);
    expect(w.emitted("submit")).toBeUndefined();
  });

  it("uses method=post so a native form.submit() never puts field values in the address", async () => {
    const w = card();
    await flushPromises();
    expect(w.get("form").attributes("method")).toBe("post");
  });

  it("syncs field values filled without an input event before checking valid", async () => {
    const value = ref("");
    const submitted = ref(0);
    const Host = defineComponent({
      setup: () => () =>
        h(
          UiAuthCard,
          { title: "Sign in", submitLabel: "Sign in", valid: value.value !== "", onSubmit: () => (submitted.value += 1) },
          () =>
            h("input", {
              id: "pw",
              "aria-label": "Password",
              type: "password",
              value: value.value,
              onInput: (event: Event) => {
                value.value = (event.target as HTMLInputElement).value;
              },
            }),
        ),
    });
    const w = mountAttached(Host, { global });
    await flushPromises();
    const field = w.get<HTMLInputElement>("#pw").element;
    // Mimic a password manager setting `.value` without dispatching `input`.
    field.value = "correct horse";
    await w.get("form").trigger("submit");
    await flushPromises();
    expect(value.value).toBe("correct horse");
    expect(submitted.value).toBe(1);
  });
});
