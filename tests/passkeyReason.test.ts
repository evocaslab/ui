import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { h } from "vue";

import { UiPasskeyReason } from "../src";
import type { PasskeyEnvironment } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const global = { plugins: [vuetify()] };
const good: PasskeyEnvironment = { isSecureContext: true, hostname: "app.example.com", hasPublicKeyCredential: true, hasJsonHelpers: true, hasCredentials: true };

/** The app's own control: a submit button inside the slot, disabled and described by what the slot hands it. */
const control = { default: (p: { blocked: boolean; describedBy: string | undefined }) => h("button", { type: "submit", disabled: p.blocked, "aria-describedby": p.describedBy }, "Use a passkey") };

describe("UiPasskeyReason", () => {
  it("writes why passkeys cannot work as a status line and links the app's control to it", async () => {
    const w = mountAttached(UiPasskeyReason, { props: { env: { ...good, isSecureContext: false } }, slots: control, global });
    const reason = w.find("[data-testid=passkey-unsupported]");
    expect(reason.attributes("role")).toBe("status");
    expect(reason.text()).toContain("https");
    const button = w.find("button");
    expect(button.attributes("aria-disabled")).toBe("true");
    expect(button.attributes("aria-describedby")).toBe(reason.attributes("id"));
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("hands an enabled control and no reason when passkeys work, and shows the status line", async () => {
    const w = mountAttached(UiPasskeyReason, { props: { env: good, status: "waiting" }, slots: control, global });
    expect(w.find("[data-testid=passkey-unsupported]").exists()).toBe(false);
    expect(w.find("button").attributes("disabled")).toBeUndefined();
    expect(w.find("button").attributes("aria-describedby")).toBeUndefined();
    expect(w.find("[data-testid=passkey-waiting]").attributes("role")).toBe("status");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("adds no button or handler, so the parent form's submit (Enter) runs the ceremony", async () => {
    let submitted = 0;
    const form = {
      render: () =>
        h("form", { onSubmit: (event: Event) => { event.preventDefault(); submitted += 1; } }, [
          h(UiPasskeyReason, { env: good }, control),
        ]),
    };
    const w = mountAttached(form, { global });
    expect(w.findAll("button")).toHaveLength(1);
    await w.find("form").trigger("submit");
    expect(submitted).toBe(1);
  });
});
