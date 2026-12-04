import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { defineComponent, h, ref } from "vue";
import { VDialog } from "vuetify/components";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  UiAboutDialog,
  UiErrorPage,
  UiProblemReport,
  UiUserMenu,
  assembleReport,
  buildProblemReport,
  canReportProblem,
  createShortcuts,
  issueLink,
  problemReportShortcut,
  redactSecrets,
  type ProblemReport,
  type ProblemReportOptions,
  type ProblemReportSubmit,
} from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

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
const env = {
  userAgent: "TestBrowser/1.0",
  brands: "Chromium 120",
  viewport: "390x844 at 3x",
  language: "uk",
  timeZone: "Europe/Kyiv",
  colorScheme: "dark",
  reducedMotion: false,
  now: new Date("2026-12-04T10:00:00Z"),
};
const base: ProblemReportOptions = {
  app: "Orders",
  version: "1.2.3",
  build: "abc123",
  page: { id: "/orders", title: "Orders", query: { view: "board", token: "s3cret", q: "free text" }, allowedKeys: ["view"] },
  user: { id: "u1", name: "Ada", role: "staff" },
  env,
};
const value = (fields: ReturnType<typeof buildProblemReport>, key: string): string | undefined => fields.find((field) => field.key === key)?.value;

describe("buildProblemReport", () => {
  it("prefills version, page, user, browser, viewport, language, time zone and time", () => {
    const fields = buildProblemReport(base);
    expect(value(fields, "app")).toBe("Orders");
    expect(value(fields, "version")).toBe("1.2.3, build abc123");
    expect(value(fields, "page")).toBe("/orders?view=board");
    expect(value(fields, "pageTitle")).toBe("Orders");
    expect(value(fields, "userId")).toBe("u1");
    expect(value(fields, "userName")).toBe("Ada");
    expect(value(fields, "userRole")).toBe("staff");
    expect(value(fields, "browser")).toBe("TestBrowser/1.0 (Chromium 120)");
    expect(value(fields, "viewport")).toBe("390x844 at 3x");
    expect(value(fields, "language")).toBe("uk");
    expect(value(fields, "timeZone")).toBe("Europe/Kyiv");
    expect(value(fields, "colorScheme")).toBe("dark");
    expect(value(fields, "time")).toBe("2026-12-04T10:00:00.000Z");
    expect(fields.every((field) => field.included)).toBe(true);
  });

  it("keeps only the allow-listed query keys of the page", () => {
    const page = value(buildProblemReport(base), "page") ?? "";
    expect(page).not.toContain("token");
    expect(page).not.toContain("free");
    expect(value(buildProblemReport({ ...base, page: { id: "/orders", query: { q: "x" } } }), "page")).toBe("/orders");
  });

  it("sends no email unless the app gives one", () => {
    expect(buildProblemReport(base).some((field) => field.key === "userEmail")).toBe(false);
    const withEmail = buildProblemReport({ ...base, user: { ...base.user, email: "ada@example.com" } });
    expect(value(withEmail, "userEmail")).toBe("ada@example.com");
  });

  it("lists recent errors unticked, redacted", () => {
    const fields = buildProblemReport({ ...base, errors: [{ message: "Failed: token=abc123 on save", at: Date.UTC(2026, 11, 4, 9, 0, 0) }] });
    const error = fields.find((field) => field.key === "error-0");
    expect(error?.included).toBe(false);
    expect(error?.label).toBe("Recent error");
    expect(error?.value).toBe("2026-12-04T09:00:00.000Z Failed: token=[redacted] on save");
  });

  it("uses the labels the app gives", () => {
    const fields = buildProblemReport({ ...base, labels: { version: "Версія" } });
    expect(fields.find((field) => field.key === "version")?.label).toBe("Версія");
  });

  it("reads the browser when no environment is given", () => {
    const fields = buildProblemReport({ app: "A" });
    expect(value(fields, "browser")).toContain(navigator.userAgent);
    expect(value(fields, "time")).toMatch(/^\d{4}-\d\d-\d\dT/);
  });
});

describe("redactSecrets", () => {
  it.each([
    ["Authorization: Bearer abc.def-ghi", "Authorization: Bearer [redacted]"],
    ["GET /x?token=abc&y=1", "GET /x?token=[redacted]&y=1"],
    ["password: hunter2", "password: [redacted]"],
    ["api_key=AKIA123", "api_key=[redacted]"],
    ["jwt eyJhbGciOiJI.eyJzdWIiOiIx.SflKxwRJSMeKKF2Q", "jwt [redacted]"],
    ["key QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVowMTIzNDU2Nzg5", "key [redacted]"],
  ])("redacts %s", (input, expected) => {
    expect(redactSecrets(input)).toBe(expected);
  });

  it("leaves plain text and short ids alone", () => {
    expect(redactSecrets("Order 12345 failed on /orders/abc")).toBe("Order 12345 failed on /orders/abc");
  });
});

describe("assembleReport", () => {
  it("leaves unticked fields out of the fields and the text", () => {
    const fields = buildProblemReport(base);
    const language = fields.find((field) => field.key === "language");
    if (language !== undefined) language.included = false;
    const report = assembleReport({ title: "T", what: "It broke", expected: "It works" }, fields);
    expect(report.fields.some((field) => field.key === "language")).toBe(false);
    expect(report.text).toContain("What happened:\nIt broke");
    expect(report.text).toContain("What I expected:\nIt works");
    expect(report.text).toContain("Version: 1.2.3, build abc123");
    expect(report.text).not.toContain("Language");
  });
});

describe("issueLink", () => {
  it("fills title and body", () => {
    const link = issueLink("https://github.com/o/r/issues/new", { title: "T", body: "body text" });
    const url = new URL(link.url);
    expect(url.searchParams.get("title")).toBe("T");
    expect(url.searchParams.get("body")).toBe("body text");
    expect(link.cut).toBe(false);
  });

  it("cuts a long body to the limit and marks it", () => {
    const link = issueLink("https://github.com/o/r/issues/new", { title: "T", body: "x".repeat(20_000) }, 3000);
    expect(link.cut).toBe(true);
    expect(link.url.length).toBeLessThanOrEqual(3000);
    expect(new URL(link.url).searchParams.get("body")?.endsWith("[cut]")).toBe(true);
  });
});

describe("entry helpers", () => {
  it("shows an entry only with submit or issueUrl", () => {
    expect(canReportProblem(undefined, undefined)).toBe(false);
    expect(canReportProblem(undefined, "")).toBe(false);
    expect(canReportProblem(undefined, "https://x.test/new")).toBe(true);
    expect(canReportProblem(async () => Promise.resolve(undefined), undefined)).toBe(true);
  });

  it("the shortcut runs the report", () => {
    const run = vi.fn();
    const registry = createShortcuts({ mac: false });
    registry.register(problemReportShortcut(run));
    registry.handle(new KeyboardEvent("keydown", { key: "y", ctrlKey: true, shiftKey: true }));
    expect(run).toHaveBeenCalledTimes(1);
  });
});

function dialog(props: { submit?: ProblemReportSubmit; issueUrl?: string; report?: ProblemReportOptions } = {}) {
  const open = ref(true);
  const Host = defineComponent({
    setup: () => () =>
      h(UiProblemReport, {
        modelValue: open.value,
        "onUpdate:modelValue": (v: boolean) => (open.value = v),
        report: props.report ?? base,
        submit: props.submit,
        issueUrl: props.issueUrl,
      }),
  });
  return { open, wrapper: mountAttached(Host, { global }) };
}
const type = (selector: string, text: string): void => {
  const element = q<HTMLTextAreaElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  element.value = text;
  element.dispatchEvent(new Event("input"));
};

describe("UiProblemReport", () => {
  it("shows every prefilled field with a tick box and is axe clean", async () => {
    dialog({ submit: async () => Promise.resolve(undefined) });
    await flushPromises();
    expect(q("[data-testid=report-field-version]")).not.toBeNull();
    expect(q("[data-testid=report-field-userId]")).not.toBeNull();
    expect(q<HTMLInputElement>("[data-testid=report-field-version]")?.checked).toBe(true);
    expect(q("[data-testid=problem-report]")?.textContent).toContain("Report a problem");
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("sends the written text and only the ticked fields, then shows the receipt", async () => {
    const submit = vi.fn<ProblemReportSubmit>(async () => Promise.resolve({ id: "R-7", url: "https://x.test/r/7" }));
    dialog({ submit });
    await flushPromises();
    type("[data-testid=report-what]", "It broke");
    q<HTMLInputElement>("[data-testid=report-field-language]")?.click();
    await flushPromises();
    q<HTMLButtonElement>("[data-testid=report-send]")?.click();
    await flushPromises();
    const sent: ProblemReport | undefined = submit.mock.calls[0]?.[0];
    expect(sent?.what).toBe("It broke");
    expect(sent?.fields.some((field) => field.key === "language")).toBe(false);
    expect(sent?.fields.some((field) => field.key === "version")).toBe(true);
    expect(q("[data-testid=report-status]")?.textContent).toContain("Report R-7 sent");
    expect(q("[data-testid=report-status] a")?.getAttribute("href")).toBe("https://x.test/r/7");
  });

  it("asks for the story before sending", async () => {
    const submit = vi.fn<ProblemReportSubmit>(async () => Promise.resolve(undefined));
    dialog({ submit });
    await flushPromises();
    q<HTMLButtonElement>("[data-testid=report-send]")?.click();
    await flushPromises();
    expect(submit).not.toHaveBeenCalled();
    expect(q("[role=alert]")?.textContent).toContain("Say what happened");
  });

  it("shows a failure and lets the user send again", async () => {
    const submit = vi.fn<ProblemReportSubmit>().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(undefined);
    dialog({ submit });
    await flushPromises();
    type("[data-testid=report-what]", "x");
    q<HTMLButtonElement>("[data-testid=report-send]")?.click();
    await flushPromises();
    expect(q("[data-testid=report-status]")?.textContent).toContain("could not be sent");
    expect(q<HTMLButtonElement>("[data-testid=report-send]")?.disabled).toBe(false);
    q<HTMLButtonElement>("[data-testid=report-send]")?.click();
    await flushPromises();
    expect(submit).toHaveBeenCalledTimes(2);
    expect(q("[data-testid=report-status]")?.textContent).toContain("Report sent");
  });

  it("without submit offers Copy and the issue link, and no Send button", async () => {
    const writeText = vi.fn(async () => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    dialog({ issueUrl: "https://github.com/o/r/issues/new" });
    await flushPromises();
    expect(q("[data-testid=report-send]")).toBeNull();
    type("[data-testid=report-what]", "It broke");
    await flushPromises();
    expect(new URL(q<HTMLAnchorElement>("[data-testid=report-issue]")?.href ?? "").searchParams.get("body")).toContain("It broke");
    q<HTMLButtonElement>("[data-testid=report-copy]")?.click();
    await flushPromises();
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(q("[data-testid=report-copied]")?.textContent).toBe("Copied");
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("says when the link text was cut", async () => {
    dialog({ issueUrl: "https://github.com/o/r/issues/new" });
    await flushPromises();
    type("[data-testid=report-what]", "y".repeat(20_000));
    await flushPromises();
    expect(q("[data-testid=report-cut]")).not.toBeNull();
  });

  it("starts fresh each time it opens", async () => {
    const { open } = dialog({ submit: async () => Promise.resolve(undefined) });
    await flushPromises();
    type("[data-testid=report-what]", "old");
    open.value = false;
    await flushPromises();
    open.value = true;
    await flushPromises();
    expect(q<HTMLTextAreaElement>("[data-testid=report-what]")?.value).toBe("");
  });
});

describe("entry points", () => {
  it("About shows the button only when reportable and emits report", async () => {
    const onReport = vi.fn();
    const open = ref(true);
    const Host = defineComponent({
      setup: () => () => h(UiAboutDialog, { modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), reportable: true, onReport }),
    });
    const wrapper = mountAttached(Host, { global });
    await flushPromises();
    wrapper.findComponent(VDialog).vm.$emit("after-enter");
    await flushPromises();
    q<HTMLButtonElement>("[data-testid=about-report]")?.click();
    expect(onReport).toHaveBeenCalledTimes(1);
  });

  it("the user panel has a Help row that closes the panel and emits report", async () => {
    const w = mountAttached(UiUserMenu, { props: { name: "Ada", reportable: true }, global });
    await w.get(".ui-usermenu__button").trigger("click");
    await w.get("[data-testid=usermenu-report]").trigger("click");
    expect(w.emitted("report")).toHaveLength(1);
    expect(w.find(".ui-usermenu__button").attributes("aria-expanded")).toBe("false");
    const plain = mountAttached(UiUserMenu, { props: { name: "Ada" }, global });
    expect(plain.find("[data-testid=usermenu-report]").exists()).toBe(false);
  });

  it("the error page has a Report button only when reportable", async () => {
    const w = mountAttached(UiErrorPage, { props: { kind: "error", reportable: true }, global });
    await w.get("[data-testid=error-report]").trigger("click");
    expect(w.emitted("report")).toHaveLength(1);
    expect(mountAttached(UiErrorPage, { props: { kind: "error" }, global }).find("[data-testid=error-report]").exists()).toBe(false);
  });
});
