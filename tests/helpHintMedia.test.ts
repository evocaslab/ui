// Built-in practice tests of UiHelpHint's `media`: keyboard, touch, reduced motion, sound, lazy loading and the pause
// button (WCAG 1.4.13 and 2.2.2). jsdom plays nothing, so play and pause are stubbed and fire the media events.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

import { UiHelpHint, type HelpMedia } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

let play: MockInstance<() => Promise<void>>;
let pause: MockInstance<() => void>;

beforeEach(() => {
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  });
  pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (this: HTMLMediaElement) {
    this.dispatchEvent(new Event("pause"));
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const media: HelpMedia = { src: "/clip.webm", poster: "/still.png", description: "Drag a card to the next column." };

function hint(value: HelpMedia = media) {
  return mountAttached(UiHelpHint, { props: { about: "Moving cards", text: "Cards move by drag.", media: value } });
}
type Hint = ReturnType<typeof hint>;
const trigger = (wrapper: Hint) => wrapper.get("[data-help-hint]").element as HTMLButtonElement;
const bubble = (wrapper: Hint) => wrapper.get(".ui-help__bubble");
const isOpen = (wrapper: Hint) => !bubble(wrapper).element.hasAttribute("hidden");
const clip = (wrapper: Hint) => wrapper.get("video").element as HTMLVideoElement;
const control = (wrapper: Hint) => wrapper.find(".ui-help__play");

async function openByFocus(wrapper: Hint): Promise<void> {
  trigger(wrapper).focus();
  await flushPromises();
}

async function lasts(wrapper: Hint, seconds: number): Promise<void> {
  Object.defineProperty(clip(wrapper), "duration", { configurable: true, value: seconds });
  await wrapper.get("video").trigger("loadedmetadata");
}

/** The pause button, focused. jsdom has no `showPopover`, so it keeps a popover's content unfocusable: drop the
 *  attribute, as the open popover of a real browser would allow it (`e2e/help-hint-media.spec.ts`). */
async function focusControl(wrapper: Hint): Promise<HTMLButtonElement> {
  bubble(wrapper).element.removeAttribute("popover");
  const button = control(wrapper).element as HTMLButtonElement;
  button.focus();
  await flushPromises();
  expect(document.activeElement).toBe(button);
  return button;
}

function reducedMotion(): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("prefers-reduced-motion"), addEventListener: () => undefined, removeEventListener: () => undefined }));
}

function key(name: string, target: EventTarget): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
}

describe("UiHelpHint media: loading and sound", () => {
  it("loads nothing before the first open, then keeps the element", async () => {
    const wrapper = hint();
    expect(wrapper.find("video").exists()).toBe(false);
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.html()).not.toContain("/clip.webm");
    expect(wrapper.html()).not.toContain("/still.png");
    await openByFocus(wrapper);
    const first = clip(wrapper);
    expect(first.getAttribute("src")).toBe("/clip.webm");
    expect(first.getAttribute("poster")).toBe("/still.png");
    trigger(wrapper).blur();
    await flushPromises();
    expect(pause).toHaveBeenCalled();
    expect(clip(wrapper)).toBe(first);
  });

  it("plays muted, with no native controls, and mutes again if something unmutes it", async () => {
    const wrapper = hint();
    await openByFocus(wrapper);
    expect(play).toHaveBeenCalled();
    expect(clip(wrapper).muted).toBe(true);
    expect(clip(wrapper).hasAttribute("controls")).toBe(false);
    expect(clip(wrapper).hasAttribute("playsinline")).toBe(true);
    clip(wrapper).muted = false;
    await wrapper.get("video").trigger("volumechange");
    expect(clip(wrapper).muted).toBe(true);
  });

  it("shows a still alone without `src`", async () => {
    const wrapper = hint({ poster: "/still.png", description: "The board with two columns." });
    await openByFocus(wrapper);
    expect(wrapper.get("img").attributes("src")).toBe("/still.png");
    expect(wrapper.find("video").exists()).toBe(false);
    expect(control(wrapper).exists()).toBe(false);
  });

  it("falls back to the still when the clip fails", async () => {
    const wrapper = hint();
    await openByFocus(wrapper);
    await wrapper.get("video").trigger("error");
    expect(wrapper.find("video").exists()).toBe(false);
    expect(wrapper.get("img").attributes("src")).toBe("/still.png");
  });
});

describe("UiHelpHint media: text and roles", () => {
  it("describes the button with the text and the description, even while closed", () => {
    const wrapper = hint();
    const describedBy = document.getElementById(trigger(wrapper).getAttribute("aria-describedby") ?? "");
    expect(describedBy?.textContent).toContain("Cards move by drag.");
    expect(describedBy?.textContent).toContain("Drag a card to the next column.");
  });

  it("shows no media without a description", async () => {
    const wrapper = hint({ ...media, description: " " });
    await openByFocus(wrapper);
    expect(wrapper.find("video").exists()).toBe(false);
    expect(wrapper.find("img").exists()).toBe(false);
    expect(bubble(wrapper).attributes("role")).toBe("tooltip");
    expect(bubble(wrapper).text()).toBe("Cards move by drag.");
  });

  it("is a named group with aria-expanded on the button, with no axe violations", async () => {
    const wrapper = hint();
    expect(bubble(wrapper).attributes("role")).toBe("group");
    expect(bubble(wrapper).attributes("aria-label")).toBe("About Moving cards");
    expect(trigger(wrapper).getAttribute("aria-expanded")).toBe("false");
    expect(trigger(wrapper).getAttribute("aria-controls")).toBe(bubble(wrapper).attributes("id"));
    await openByFocus(wrapper);
    await lasts(wrapper, 8);
    expect(trigger(wrapper).getAttribute("aria-expanded")).toBe("true");
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});

describe("UiHelpHint media: pause button", () => {
  it("a clip over 5 s loops and has a pause button; a short one plays once without it", async () => {
    const wrapper = hint();
    await openByFocus(wrapper);
    await lasts(wrapper, 5);
    expect(control(wrapper).exists()).toBe(false);
    expect(clip(wrapper).loop).toBe(false);
    await lasts(wrapper, 5.5);
    expect(control(wrapper).attributes("aria-label")).toBe("Pause the clip");
    expect(clip(wrapper).loop).toBe(true);
  });

  it("an unknown length counts as long", async () => {
    const wrapper = hint();
    await openByFocus(wrapper);
    await lasts(wrapper, Number.POSITIVE_INFINITY);
    expect(control(wrapper).exists()).toBe(true);
  });

  it("pauses and plays, and a paused clip stays paused after a reopen", async () => {
    const wrapper = hint();
    await openByFocus(wrapper);
    await lasts(wrapper, 8);
    await control(wrapper).trigger("click");
    expect(control(wrapper).attributes("aria-label")).toBe("Play the clip");
    expect(isOpen(wrapper)).toBe(true);
    trigger(wrapper).blur();
    await flushPromises();
    play.mockClear();
    await openByFocus(wrapper);
    expect(play).not.toHaveBeenCalled();
    await control(wrapper).trigger("click");
    expect(play).toHaveBeenCalledTimes(1);
    expect(control(wrapper).attributes("aria-label")).toBe("Pause the clip");
  });

  it("offers Play when the browser refuses to start a short clip", async () => {
    play.mockImplementation(() => Promise.reject(new Error("NotAllowedError")));
    const wrapper = hint();
    await openByFocus(wrapper);
    await lasts(wrapper, 3);
    expect(control(wrapper).attributes("aria-label")).toBe("Play the clip");
  });
});

describe("UiHelpHint media: keyboard", () => {
  it("opens on focus; focus can move to the pause button and the hint stays open", async () => {
    const wrapper = hint();
    await openByFocus(wrapper);
    await lasts(wrapper, 8);
    const button = await focusControl(wrapper);
    expect(button.tabIndex).toBe(0);
    // Next in the document after the info button, so it is the next Tab stop.
    expect(trigger(wrapper).compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(isOpen(wrapper)).toBe(true);
    button.blur();
    await flushPromises();
    expect(isOpen(wrapper)).toBe(false);
  });

  it("Escape on the pause button closes, pauses, returns focus and does not reach a parent", async () => {
    const wrapper = hint();
    await openByFocus(wrapper);
    await lasts(wrapper, 8);
    const button = await focusControl(wrapper);
    const parent = vi.fn();
    document.body.addEventListener("keydown", parent);
    key("Escape", button);
    await flushPromises();
    expect(isOpen(wrapper)).toBe(false);
    expect(document.activeElement).toBe(trigger(wrapper));
    expect(pause).toHaveBeenCalled();
    expect(parent).not.toHaveBeenCalled();
    document.body.removeEventListener("keydown", parent);
  });

  it("is hoverable and persistent: the pointer on the bubble keeps it open with no timeout", async () => {
    vi.useFakeTimers();
    const wrapper = hint();
    await wrapper.trigger("mouseenter");
    await bubble(wrapper).trigger("mouseenter");
    vi.advanceTimersByTime(60_000);
    await nextTick();
    expect(isOpen(wrapper)).toBe(true);
    vi.useRealTimers();
  });
});

describe("UiHelpHint media: touch", () => {
  it("a tap opens it, a tap on the clip's button keeps it open, a tap outside closes it", async () => {
    const wrapper = hint();
    // A tap focuses the button, fires an emulated mouseenter, then a click.
    trigger(wrapper).focus();
    await wrapper.trigger("mouseenter");
    await wrapper.get("[data-help-hint]").trigger("click");
    await flushPromises();
    expect(isOpen(wrapper)).toBe(true);
    await lasts(wrapper, 8);
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    control(wrapper).element.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    await control(wrapper).trigger("click");
    expect(isOpen(wrapper)).toBe(true);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flushPromises();
    expect(isOpen(wrapper)).toBe(false);
  });

  it("a click pins it without focus, and a second tap closes it", async () => {
    const wrapper = hint();
    await wrapper.get("[data-help-hint]").trigger("click");
    await flushPromises();
    expect(isOpen(wrapper)).toBe(true);
    await wrapper.get("[data-help-hint]").trigger("click");
    expect(isOpen(wrapper)).toBe(false);
  });
});

describe("UiHelpHint media: reduced motion", () => {
  it("shows the still poster and never creates or plays the clip", async () => {
    reducedMotion();
    const wrapper = hint();
    await openByFocus(wrapper);
    expect(wrapper.find("video").exists()).toBe(false);
    expect(wrapper.get("img").attributes("src")).toBe("/still.png");
    expect(wrapper.html()).not.toContain("/clip.webm");
    expect(control(wrapper).exists()).toBe(false);
    expect(play).not.toHaveBeenCalled();
    expect(bubble(wrapper).text()).toContain("Drag a card to the next column.");
  });

  it("the pause button has a 44 px target", () => {
    const css = readFileSync(resolve(process.cwd(), "src/helpHint.css"), "utf8");
    expect(css).toMatch(/\.ui-help__play \{[^}]*inline-size: 2\.75rem;[^}]*block-size: 2\.75rem;/u);
  });
});
