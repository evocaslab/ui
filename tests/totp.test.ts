import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { UiServerOlderNotice, UiTotpSetup } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const QR = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>';
const global = { plugins: [vuetify()] };

describe("UiTotpSetup", () => {
  it("shows the QR as an image with alt text, the secret as text, and submits only a 6-digit code", async () => {
    const w = mountAttached(UiTotpSetup, { props: { qrSvg: QR, secret: "ABC123" }, global });
    const img = w.find("img");
    expect(img.attributes("src")).toMatch(/^data:image\/svg\+xml;charset=utf-8,/u);
    expect(img.attributes("alt")).not.toBe("");
    expect(w.find("code").text()).toBe("ABC123");
    const submit = w.find("button[type=submit]");
    expect(submit.attributes("disabled")).toBeDefined();
    await w.find("input").setValue("12345");
    expect(submit.attributes("disabled")).toBeDefined();
    await w.find("input").setValue("123456");
    expect(submit.attributes("disabled")).toBeUndefined();
    await w.find("form").trigger("submit");
    expect(w.emitted("submit")).toHaveLength(1);
    expect(w.emitted("update:code")?.at(-1)).toEqual(["123456"]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("is busy and blocked while busy, and shows the error as text", async () => {
    const w = mountAttached(UiTotpSetup, { props: { qrSvg: QR, secret: "S", code: "123456", busy: true, error: "Wrong code." }, global });
    expect(w.attributes("aria-busy")).toBe("true");
    expect(w.find("button[type=submit]").attributes("disabled")).toBeDefined();
    await w.find("form").trigger("submit");
    await nextTick();
    expect(w.emitted("submit")).toBeUndefined();
    expect(w.text()).toContain("Wrong code.");
  });
});

describe("UiServerOlderNotice", () => {
  const notice = (server: number | undefined) => mountAttached(UiServerOlderNotice, { props: { serverRevision: server, pageRevision: 3 }, global });

  it("shows only when the server is older, with both revisions", () => {
    expect(notice(2).text()).toContain("server API 2, page API 3");
    expect(notice(3).text()).toBe("");
    expect(notice(4).text()).toBe("");
    expect(notice(undefined).text()).toBe("");
  });

  it("is a status region even when empty", () => {
    expect(notice(3).attributes("role")).toBe("status");
  });
});
