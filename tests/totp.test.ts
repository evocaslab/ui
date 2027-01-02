import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, nextTick, ref } from "vue";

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

  it("bare: no form and no button, the code still reaches v-model, and a host form submits it", async () => {
    const submitted: string[] = [];
    const host = defineComponent({
      components: { UiTotpSetup },
      setup() {
        const code = ref("");
        const onSubmit = () => submitted.push(code.value);
        return { code, onSubmit, QR };
      },
      template: '<form @submit.prevent="onSubmit"><UiTotpSetup v-model:code="code" bare :qr-svg="QR" secret="S" /><button type="submit">Go</button></form>',
    });
    const w = mountAttached(host, { global });
    expect(w.findAll("form")).toHaveLength(1);
    expect(w.findAll("button[type=submit]")).toHaveLength(1);
    expect(w.find(".ui-totp").element.tagName).toBe("DIV");
    await w.find("input").setValue("123456");
    await w.find("form").trigger("submit");
    expect(submitted).toEqual(["123456"]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
    const alone = mountAttached(UiTotpSetup, { props: { qrSvg: QR, secret: "S", bare: true }, global });
    expect(alone.find("form").exists()).toBe(false);
    expect(alone.find("button[type=submit]").exists()).toBe(false);
    await alone.find("input").setValue("123456");
    expect(alone.emitted("update:code")?.at(-1)).toEqual(["123456"]);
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

  it("accepts a pasted code with spaces and explains a wrong length while keeping focus in the field", async () => {
    const w = mountAttached(UiTotpSetup, { props: { qrSvg: QR, secret: "S" }, global });
    const field = w.get<HTMLInputElement>("input[name=otp]");
    expect(field.attributes("maxlength")).toBeUndefined();
    await field.setValue("12345");
    await w.find("form").trigger("submit");
    await nextTick();
    expect(w.emitted("submit")).toBeUndefined();
    expect(w.text()).toContain("Enter 6 digits.");
    expect(document.activeElement).toBe(field.element);
    await field.setValue("123 456");
    expect(w.text()).not.toContain("Enter 6 digits.");
    expect(w.find("button[type=submit]").attributes("disabled")).toBeUndefined();
    await w.find("form").trigger("submit");
    expect(w.emitted("submit")).toHaveLength(1);
    expect(w.emitted("update:code")?.at(-1)).toEqual(["123 456"]);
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
