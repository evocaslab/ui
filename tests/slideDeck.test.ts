import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { UiSlideDeck } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe, vuetify } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const titles = ["One", "Two", "Three", "Four"];

function mountDeck() {
  const model = ref(0);
  const longpresses = ref(0);
  // A small parent that holds the v-model, as a real consumer does.
  const host = defineComponent({
    render: () =>
      h(
        UiSlideDeck,
        {
          label: "Tour",
          slides: titles,
          modelValue: model.value,
          "onUpdate:modelValue": (value: number) => {
            model.value = value;
          },
          onLongpress: () => {
            longpresses.value += 1;
          },
        },
        { slide: ({ title }: { title: string }) => h("p", `Body of ${title}`) },
      ),
  });
  const wrapper = mountAttached(host, { global: { plugins: [vuetify()] } });
  const root = wrapper.get(".ui-slide-deck").element as HTMLElement;
  root.getBoundingClientRect = () => ({ left: 0, width: 400, top: 0, height: 200, right: 400, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });
  return { wrapper, model, longpresses, root };
}

function pointer(root: HTMLElement, type: string, x: number, y = 20): void {
  root.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: "touch", bubbles: true, button: 0 }));
}

describe("UiSlideDeck", () => {
  it("is a named carousel with slides named N of M, and only the slide in view is not inert", () => {
    const { wrapper } = mountDeck();
    const region = wrapper.get(".ui-slide-deck");
    expect(region.attributes("aria-roledescription")).toBe("carousel");
    expect(region.attributes("aria-label")).toBe("Tour");
    const slides = wrapper.findAll("[aria-roledescription='slide']");
    expect(slides.map((s) => s.attributes("aria-label"))).toEqual(["1 of 4: One", "2 of 4: Two", "3 of 4: Three", "4 of 4: Four"]);
    expect(slides.map((s) => s.attributes("inert") !== undefined)).toEqual([false, true, true, true]);
  });

  it("announces the slide in view politely", async () => {
    const { wrapper, root } = mountDeck();
    const live = wrapper.get("[aria-live='polite']");
    expect(live.text()).toBe("Slide 1 of 4: One");
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await nextTick();
    expect(live.text()).toBe("Slide 2 of 4: Two");
  });

  it("moves by the keys, stays inside the ends and jumps by digit, Home and End", async () => {
    const { model, root } = mountDeck();
    const press = async (key: string, shiftKey = false) => {
      root.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }));
      await nextTick();
    };
    await press("ArrowLeft");
    expect(model.value).toBe(0);
    await press(" ");
    await press("PageDown");
    expect(model.value).toBe(2);
    await press(" ", true);
    expect(model.value).toBe(1);
    await press("End");
    expect(model.value).toBe(3);
    await press("ArrowRight");
    expect(model.value).toBe(3);
    await press("Home");
    expect(model.value).toBe(0);
    await press("3");
    expect(model.value).toBe(2);
  });

  it("moves by the dots and the buttons, which are real buttons of at least the named size", async () => {
    const { wrapper, model } = mountDeck();
    const dots = wrapper.findAll(".ui-slide-deck__dot");
    expect(dots).toHaveLength(4);
    expect(dots[0]?.attributes("aria-current")).toBe("true");
    expect(dots[2]?.attributes("aria-label")).toBe("Go to slide 3: Three");
    await dots[2]?.trigger("click");
    expect(model.value).toBe(2);
    const [previous, next] = wrapper.findAll(".ui-slide-deck__step");
    await next?.trigger("click");
    expect(model.value).toBe(3);
    expect(next?.attributes("aria-disabled")).toBe("true");
    await previous?.trigger("click");
    expect(model.value).toBe(2);
    const css = readFileSync(resolve(process.cwd(), "src/slideDeck.css"), "utf8");
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("@media print");
  });

  it("staggers the entrance of the slide in view, on screen and with motion only", async () => {
    const { model, wrapper } = mountDeck();
    const active = () => wrapper.findAll(".ui-slide-deck__slide--active");
    expect(active()).toHaveLength(1);
    model.value = 1;
    await nextTick();
    expect(active()).toHaveLength(1);
    expect(active()[0]?.attributes("aria-label")).toContain("2");
    const css = readFileSync(resolve(process.cwd(), "src/slideDeck.css"), "utf8");
    expect(css).toContain("@media screen and (prefers-reduced-motion: no-preference)");
    expect(css).toContain("@keyframes ui-slide-deck-enter");
  });

  it("moves on a far drag and springs back a short one", async () => {
    const { model, root } = mountDeck();
    pointer(root, "pointerdown", 300);
    pointer(root, "pointermove", 150);
    pointer(root, "pointerup", 150);
    await nextTick();
    expect(model.value).toBe(1);
    pointer(root, "pointerdown", 300);
    pointer(root, "pointermove", 290);
    pointer(root, "pointerup", 290);
    await nextTick();
    expect(model.value).toBe(1);
  });

  it("moves on a tap in the left or right third and not on the middle", async () => {
    const { model, root } = mountDeck();
    pointer(root, "pointerdown", 380);
    pointer(root, "pointerup", 380);
    await nextTick();
    expect(model.value).toBe(1);
    pointer(root, "pointerdown", 200);
    pointer(root, "pointerup", 200);
    await nextTick();
    expect(model.value).toBe(1);
    pointer(root, "pointerdown", 20);
    pointer(root, "pointerup", 20);
    await nextTick();
    expect(model.value).toBe(0);
  });

  it("does not turn a tap on a button into a slide change", async () => {
    const { wrapper, model } = mountDeck();
    const next = wrapper.findAll(".ui-slide-deck__step")[1]?.element as HTMLElement;
    next.dispatchEvent(new PointerEvent("pointerdown", { clientX: 390, clientY: 20, pointerId: 1, bubbles: true, button: 0 }));
    next.dispatchEvent(new PointerEvent("pointerup", { clientX: 390, clientY: 20, pointerId: 1, bubbles: true, button: 0 }));
    await nextTick();
    expect(model.value).toBe(0);
  });

  it("emits longpress for a still press", async () => {
    const { longpresses, root } = mountDeck();
    pointer(root, "pointerdown", 200);
    await new Promise((done) => setTimeout(done, 560));
    expect(longpresses.value).toBe(1);
    pointer(root, "pointerup", 200);
  });

  it("moves on a sideways wheel", async () => {
    const { model, root } = mountDeck();
    root.dispatchEvent(new WheelEvent("wheel", { deltaX: 90, deltaY: 3, bubbles: true, cancelable: true }));
    await nextTick();
    expect(model.value).toBe(1);
  });

  it("emits language and group from L, [ and ], and opens and closes the key help with ? and Escape", async () => {
    const { wrapper, root } = mountDeck();
    const press = async (key: string) => {
      root.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      await nextTick();
    };
    const deck = wrapper.getComponent(UiSlideDeck);
    await press("l");
    await press("[");
    await press("]");
    expect(deck.emitted("language")).toHaveLength(1);
    expect(deck.emitted("group")).toEqual([[-1], [1]]);
    expect(wrapper.find(".ui-hotkey-help").exists()).toBe(false);
    await press("?");
    const help = wrapper.get(".ui-hotkey-help");
    expect(help.attributes("aria-label")).toBe("Keyboard shortcuts");
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
    await press("Escape");
    expect(wrapper.find(".ui-hotkey-help").exists()).toBe(false);
  });

  it("toggles full screen with F: enters on the deck, leaves when already in full screen", async () => {
    const { root } = mountDeck();
    const enter = vi.fn(() => Promise.resolve());
    const leave = vi.fn(() => Promise.resolve());
    root.requestFullscreen = enter;
    Object.defineProperty(document, "exitFullscreen", { value: leave, configurable: true });
    const press = async () => {
      root.dispatchEvent(new KeyboardEvent("keydown", { key: "F", bubbles: true, cancelable: true }));
      await nextTick();
    };
    try {
      await press();
      expect(enter).toHaveBeenCalledTimes(1);
      expect(leave).not.toHaveBeenCalled();
      Object.defineProperty(document, "fullscreenElement", { value: root, configurable: true });
      await press();
      expect(leave).toHaveBeenCalledTimes(1);
      expect(enter).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(document, "fullscreenElement");
      Reflect.deleteProperty(document, "exitFullscreen");
    }
  });

  it("passes axe", async () => {
    const { wrapper } = mountDeck();
    const results = await runAxe(wrapper.element);
    expect(results.violations).toEqual([]);
  });
});
