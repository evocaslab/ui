import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UiChangePasswordForm } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

// The change spec's one Done-when line: current and new password, the app's function, the shown result.
type Change =(values: { current: string; password: string }) => Promise<void>;

function mountForm(change: Change) {
  const form = mountAttached(UiChangePasswordForm, { props: { change, errorText: (error: unknown) => (error as Error).message, username: "ann@example.org" } });
  const inputs = () => form.findAll("input:not([aria-hidden])");
  const fill = async (current: string, password: string, repeat = password): Promise<void> => {
    await inputs()[0]?.setValue(current);
    await inputs()[1]?.setValue(password);
    await inputs()[2]?.setValue(repeat);
  };
  const submit = async (): Promise<void> => {
    await form.trigger("submit");
    await flushPromises();
  };
  const values = () => inputs().map((input) => (input.element as HTMLInputElement).value);
  return { form, fill, submit, values };
}

describe("UiChangePasswordForm", () => {
  it("is one form for the current password, the new one and its repeat, with one submit button", async () => {
    const { form } = mountForm(vi.fn<Change>());
    expect(form.element.tagName).toBe("FORM");
    expect(form.findAll("input[autocomplete=current-password]")).toHaveLength(1);
    expect(form.findAll("input[autocomplete=new-password]")).toHaveLength(2);
    expect(form.findAll("button[type=submit]")).toHaveLength(1);
    expect((await axe.run(form.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("is keyboard ready: each field then its reveal button, Save last, and Save is what Enter submits", () => {
    const { form } = mountForm(vi.fn<Change>());
    const stops = [...(form.element as HTMLElement).querySelectorAll<HTMLElement>("input:not([tabindex='-1']), button")];
    expect(stops.map((stop) => stop.getAttribute("autocomplete") ?? stop.getAttribute("aria-label") ?? stop.textContent)).toEqual([
      "current-password",
      "Show the password",
      "new-password",
      "Show the password",
      "new-password",
      "Show the password",
      "Save",
    ]);
    expect(stops.filter((stop) => stop.getAttribute("type") === "submit")).toHaveLength(1);
    expect(stops.some((stop) => stop.tabIndex < 0)).toBe(false);
  });

  it("calls the app with both passwords, says Saved, clears the fields and emits changed", async () => {
    const change = vi.fn<Change>().mockResolvedValue();
    const { form, fill, submit, values } = mountForm(change);
    await fill("old secret", "a new long password");
    await submit();
    expect(change).toHaveBeenCalledExactlyOnceWith({ current: "old secret", password: "a new long password" });
    expect(form.get("[role=status].ui-settings-card__status").text()).toBe("Saved");
    expect(values()).toEqual(["", "", ""]);
    expect(form.emitted("changed")).toHaveLength(1);
  });

  it("drops the Saved line once the person types again", async () => {
    const { form, fill, submit } = mountForm(vi.fn<Change>().mockResolvedValue());
    await fill("old secret", "a new long password");
    await submit();
    await fill("x", "");
    expect(form.get("[role=status].ui-settings-card__status").text()).toBe("");
  });

  it("shows the app's message for a failure and keeps the fields", async () => {
    const { form, fill, submit, values } = mountForm(vi.fn<Change>().mockRejectedValue(new Error("Wrong current password")));
    await fill("old secret", "a new long password");
    await submit();
    expect(form.get(".ui-settings-card__error[role=alert]").text()).toBe("Wrong current password");
    expect(values()).toEqual(["old secret", "a new long password", "a new long password"]);
    expect(form.emitted("changed")).toBeUndefined();
  });

  it("says what is missing instead of calling the app", async () => {
    const change = vi.fn<Change>();
    const { form, fill, submit } = mountForm(change);
    await submit();
    expect(form.text()).toContain("Enter your current password.");
    await fill("old secret", "short");
    await submit();
    expect(form.get(".ui-settings-card__error[role=alert]").text()).toBe("The new password does not meet the rules above, or the two do not match.");
    await fill("old secret", "a new long password", "another long password");
    await submit();
    expect(change).not.toHaveBeenCalled();
  });

  it("disables the button and ignores a second submit while the app works", async () => {
    let done = (): void => undefined;
    const change = vi.fn<Change>().mockReturnValue(
      new Promise<void>((resolveDone) => {
        done = resolveDone;
      }),
    );
    const { form, fill, submit } = mountForm(change);
    await fill("old secret", "a new long password");
    await submit();
    expect(form.get("button[type=submit]").attributes("aria-disabled")).toBe("true");
    await submit();
    expect(change).toHaveBeenCalledOnce();
    done();
    await flushPromises();
    expect(form.get("button[type=submit]").attributes("disabled")).toBeUndefined();
  });
});
