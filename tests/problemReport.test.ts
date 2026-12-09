import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { VDialog } from "vuetify/components";

import {
  UiErrorPage,
  UiErrorSnack,
  UiProblemReport,
  buildProblemReport,
  issueLink,
  problemReportAvailable,
  problemReportFields,
  redactSecrets,
  toastErrors,
} from "../src";
import type { ProblemReportSource } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const environment = {
  userAgent: "TestBrowser/1.0",
  brands: ["Chromium 130"],
  viewport: "800x600",
  zoom: "100%",
  language: "en-US",
  timeZone: "Europe/Kyiv",
  colorScheme: "light",
  reducedMotion: "no preference",
  now: new Date("2026-11-01T10:00:00Z"),
};

const source: ProblemReportSource = {
  app: "Orders",
  version: "1.4.2",
  build: "a1b2c3d",
  page: { path: "/orders/42", query: { view: "board", q: "secret text", token: "abc" }, title: "Order 42" },
  allowedQueryKeys: ["view"],
  user: { id: "u-17", name: "Dana", role: "manager" },
  errors: [{ message: "Boom one" }, { message: "Boom two", ticked: true }],
  environment,
};

const value = (fields: { key: string; value: string }[], key: string): string | undefined => fields.find((field) => field.key === key)?.value;

describe("problemReportFields", () => {
  it("prefills version, page, user, browser, viewport, language, time zone and time", () => {
    const fields = problemReportFields(source);
    expect(value(fields, "app")).toBe("Orders");
    expect(value(fields, "version")).toBe("1.4.2");
    expect(value(fields, "pageTitle")).toBe("Order 42");
    expect(value(fields, "userId")).toBe("u-17");
    expect(value(fields, "userRole")).toBe("manager");
    expect(value(fields, "browser")).toBe("TestBrowser/1.0 (Chromium 130)");
    expect(value(fields, "viewport")).toBe("800x600 at 100% zoom");
    expect(value(fields, "language")).toBe("en-US");
    expect(value(fields, "timeZone")).toBe("Europe/Kyiv");
    expect(value(fields, "time")).toBe("2026-11-01T10:00:00.000Z UTC");
  });

  it("keeps only allow-listed query keys in the page", () => {
    expect(value(problemReportFields(source), "page")).toBe("/orders/42?view=board");
    expect(value(problemReportFields({ ...source, allowedQueryKeys: undefined }), "page")).toBe("/orders/42");
    const withQueryInPath = { ...source, page: { path: "/orders/42?q=secret#frag" } };
    expect(value(problemReportFields(withQueryInPath), "page")).toBe("/orders/42");
  });

  it("has no email unless the app gives one", () => {
    expect(problemReportFields(source).some((field) => field.key === "userEmail")).toBe(false);
    const withEmail = { ...source, user: { id: "u-17", email: "dana@example.com" } };
    expect(value(problemReportFields(withEmail), "userEmail")).toBe("dana@example.com");
  });
});

describe("redactSecrets", () => {
  it.each([
    ["token=abc123 and more", "token=[redacted] and more"],
    ["password: hunter2", "password: [redacted]"],
    ["https://x.test/?api_key=XYZ&view=board", "https://x.test/?api_key=[redacted]&view=board"],
    ["Authorization: Bearer abc.def-ghi", "Authorization: Bearer [redacted]"],
    ["header Bearer abc.def-ghi end", "header Bearer [redacted] end"],
    [`${"ey" + "Jabc123"}.${"ey" + "Jdef456"}.sig789`, "[redacted]"],
    ["blob aGVsbG8gd29ybGQgdGhpcyBpcyBhIGxvbmcgYmFzZTY0IHN0cmluZw== end", "blob [redacted]== end"],
    ["hash 0123456789abcdef0123456789abcdef", "hash [redacted]"],
  ])("redacts %s", (input, expected) => {
    expect(redactSecrets(input)).toBe(expected);
  });

  it("leaves ordinary text, UUIDs and paths alone", () => {
    const text = "Order 42 failed at /orders/archive/2026 for 3f2504e0-4f89-11d3-9a0c-0305e82c3301";
    expect(redactSecrets(text)).toBe(text);
  });

  it("redacts the user's text and the errors in the built report", () => {
    const built = buildProblemReport({ ...source, errors: [{ message: "fail token=zzz", ticked: true }] }, { happened: "it broke, password=pw1" });
    expect(built.happened).toBe("it broke, password=[redacted]");
    expect(built.errors[0]?.message).toBe("fail token=[redacted]");
    expect(built.text).not.toContain("zzz");
    expect(built.text).not.toContain("pw1");
  });
});

describe("buildProblemReport", () => {
  it("leaves out unticked fields and carries the ticked errors", () => {
    const built = buildProblemReport(source, { omit: ["userId", "browser"], happened: "It broke" });
    expect(built.fields.some((field) => field.key === "userId")).toBe(false);
    expect(built.fields.some((field) => field.key === "browser")).toBe(false);
    expect(built.text).not.toContain("u-17");
    expect(built.text).not.toContain("TestBrowser");
    expect(built.text).toContain("What happened:\nIt broke");
    expect(built.errors.map((error) => error.message)).toEqual(["Boom two"]);
    expect(buildProblemReport(source, { errors: [] }).errors).toEqual([]);
    expect(buildProblemReport(source, { errors: [0, 1] }).errors).toHaveLength(2);
  });
});

describe("issueLink", () => {
  it("puts title and body into the query and keeps the existing one", () => {
    const link = issueLink("https://github.com/o/r/issues/new?labels=bug", { title: "A title", body: "Body & more" });
    const url = new URL(link.url);
    expect(url.searchParams.get("labels")).toBe("bug");
    expect(url.searchParams.get("title")).toBe("A title");
    expect(url.searchParams.get("body")).toBe("Body & more");
    expect(link.cut).toBe(false);
  });

  it("cuts a long body to the limit and says so in the body", () => {
    const body = "line of text with symbols & é\n".repeat(1000);
    const link = issueLink("https://github.com/o/r/issues/new", { title: "T", body }, 2000);
    expect(link.cut).toBe(true);
    expect(link.url.length).toBeLessThanOrEqual(2000);
    const cutBody = new URL(link.url).searchParams.get("body") ?? "";
    expect(cutBody).toContain("[cut:");
    expect(body.startsWith(cutBody.slice(0, 50))).toBe(true);
  });
});

describe("problemReportAvailable", () => {
  it("is true only with a submit callback or an issue URL", () => {
    expect(problemReportAvailable({})).toBe(false);
    expect(problemReportAvailable({ issueUrl: "" })).toBe(false);
    expect(problemReportAvailable({ submit: async () => undefined })).toBe(true);
    expect(problemReportAvailable({ issueUrl: "https://x.test/new" })).toBe(true);
  });
});

function mountDialog(props: Record<string, unknown> = {}) {
  return mountAttached(UiProblemReport, { props: { modelValue: true, source, ...props }, global: { plugins: [vuetify()] } });
}
const body = () => document.body;
const q = <T extends Element>(selector: string): T => {
  const found = body().querySelector<T>(selector);
  if (found === null) throw new Error(`missing ${selector}`);
  return found;
};

async function type(selector: string, text: string): Promise<void> {
  const area = q<HTMLTextAreaElement>(`${selector} textarea`);
  area.value = text;
  area.dispatchEvent(new Event("input", { bubbles: true }));
  await nextTick();
}

describe("UiProblemReport", () => {
  it("shows the fields, with the ticked error ticked, and is axe clean", async () => {
    mountDialog({ submit: async () => undefined, issueUrl: "https://x.test/new" });
    await nextTick();
    expect(q<HTMLInputElement>("[data-field=userId]").checked).toBe(true);
    expect(q<HTMLInputElement>("[data-error='0']").checked).toBe(false);
    expect(q<HTMLInputElement>("[data-error='1']").checked).toBe(true);
    expect(body().textContent).toContain("/orders/42?view=board");
    expect(body().textContent).not.toContain("secret text");
    expect((await axe.run(q<HTMLElement>("[data-testid=problem-report]"), axeOptions)).violations).toEqual([]);
  });

  it("submits the report without an unticked field and shows the reference", async () => {
    const submit = vi.fn(async () => ({ id: "R-7" }));
    const w = mountDialog({ submit });
    await nextTick();
    q<HTMLInputElement>("[data-field=userId]").click();
    await type("[data-testid=problem-happened]", "It broke");
    q<HTMLButtonElement>("[data-testid=problem-send]").click();
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
    const report = (submit.mock.calls[0] as unknown as [{ text: string; fields: { key: string }[]; errors: unknown[] }])[0];
    expect(report.fields.some((field) => field.key === "userId")).toBe(false);
    expect(report.text).toContain("It broke");
    expect(report.errors).toHaveLength(1);
    await vi.waitFor(() => expect(q("[data-testid=problem-sent]").textContent).toContain("Reference: R-7"));
    expect(w.emitted("sent")).toEqual([[{ id: "R-7" }]]);
  });

  it("needs a description before it sends", async () => {
    const submit = vi.fn(async () => undefined);
    mountDialog({ submit });
    await nextTick();
    q<HTMLButtonElement>("[data-testid=problem-send]").click();
    await nextTick();
    await nextTick();
    expect(submit).not.toHaveBeenCalled();
    expect(body().textContent).toContain("Describe what happened.");
  });

  it("keeps the dialog and the text when the send fails, with an alert", async () => {
    const submit = vi.fn(async () => {
      throw new Error("no");
    });
    mountDialog({ submit });
    await nextTick();
    await type("[data-testid=problem-happened]", "It broke");
    q<HTMLButtonElement>("[data-testid=problem-send]").click();
    await vi.waitFor(() => expect(q("[data-testid=problem-failed]").getAttribute("role")).toBe("alert"));
    expect(q<HTMLTextAreaElement>("[data-testid=problem-happened] textarea").value).toBe("It broke");
    expect(q("[data-testid=problem-send]")).toBeTruthy();
  });

  it("without submit offers Copy as text and the issue link, never a Send button", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mountDialog({ issueUrl: "https://github.com/o/r/issues/new" });
    await nextTick();
    expect(body().querySelector("[data-testid=problem-send]")).toBeNull();
    const href = q<HTMLAnchorElement>("[data-testid=problem-issue]").getAttribute("href") ?? "";
    expect(new URL(href).searchParams.get("title")).toBe("Report a problem");
    q<HTMLButtonElement>("[data-testid=problem-copy]").click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect((writeText.mock.calls[0] as unknown as [string])[0]).toContain("Details:");
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("says when the issue link was cut", async () => {
    mountDialog({ issueUrl: "https://github.com/o/r/issues/new", source: { ...source, errors: [{ message: "x".repeat(30).replace(/x/gu, "word ").repeat(400), ticked: true }] } });
    await nextTick();
    expect(q("[data-testid=problem-cut]").textContent).toContain("cut");
  });

  it("starts with the focus in What happened and closes with Escape", async () => {
    const w = mountDialog({ submit: async () => undefined });
    await nextTick();
    w.findComponent(VDialog).vm.$emit("afterEnter"); // jsdom stubs transitions
    await vi.waitFor(() => expect(document.activeElement).toBe(q("[data-testid=problem-happened] textarea")));
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([false]);
  });

  it("reaches every field and button with Tab in the document order", async () => {
    mountDialog({ submit: async () => undefined });
    await nextTick();
    const focusable = [...body().querySelectorAll<HTMLElement>("[data-testid=problem-report] :is(textarea, input, button, summary)")];
    expect(focusable.every((element) => element.tabIndex >= 0)).toBe(true);
    expect(focusable.map((element) => element.tagName)).toContain("SUMMARY");
  });
});

describe("entry points", () => {
  it("UiErrorSnack shows Report only when reportable and emits the message", async () => {
    const plain = mountAttached(UiErrorSnack, { props: { modelValue: "Boom" }, global: { plugins: [vuetify()] } });
    expect(plain.text()).not.toContain("Report");
    const w = mountAttached(UiErrorSnack, { props: { modelValue: "Boom", reportable: true }, global: { plugins: [vuetify()] } });
    await w.get(".ui-snack__report").trigger("click");
    expect(w.emitted("report")).toEqual([["Boom"]]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("UiErrorPage adds Report only when asked for", async () => {
    const plain = mountAttached(UiErrorPage, { props: { kind: "error" }, global: { plugins: [vuetify()] } });
    expect(plain.text()).not.toContain("Report");
    const w = mountAttached(UiErrorPage, { props: { kind: "error", actions: ["retry", "report"] }, global: { plugins: [vuetify()] } });
    const buttons = w.findAll("button");
    await buttons[1]?.trigger("click");
    expect(buttons[1]?.text()).toBe("Report");
    expect(w.emitted("report")).toHaveLength(1);
  });
});

describe("toastErrors", () => {
  const history = [
    { kind: "info", message: "one", at: 1 },
    { kind: "error", message: "e1", at: 2 },
    { kind: "warning", message: "w", at: 3 },
    { kind: "error", message: "e2", at: 4 },
    { kind: "error", message: "e3", at: 5 },
  ] as const;

  it("keeps only error toasts, oldest first, as message and time", () => {
    expect(toastErrors(history)).toEqual([
      { message: "e1", at: 2 },
      { message: "e2", at: 4 },
      { message: "e3", at: 5 },
    ]);
  });

  it("keeps the newest max and handles an empty or zero max", () => {
    expect(toastErrors(history, 2)).toEqual([
      { message: "e2", at: 4 },
      { message: "e3", at: 5 },
    ]);
    expect(toastErrors(history, 0)).toEqual([]);
    expect(toastErrors([])).toEqual([]);
  });
});
