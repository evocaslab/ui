import { mount } from "@vue/test-utils";
import axe from "axe-core";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";

// A mounted fragment is not a page: the page-level landmark rule does not apply to it.
export const axeOptions = { rules: { region: { enabled: false } } };

let axeTail: Promise<unknown> = Promise.resolve();

/**
 * `axe.run`, one at a time. A case that times out leaves its run going, and a second run beside it fails with
 * "Axe is already running", so the next case fails for the first one's slowness.
 */
export function runAxe(context: axe.ElementContext): Promise<axe.AxeResults> {
  const run = axeTail.then(() => axe.run(context, axeOptions));
  axeTail = run.catch(() => undefined);
  return run;
}

/** Wait for every run started with `runAxe`: call it in `afterEach`, before the page is cleared. */
export async function settleAxe(): Promise<void> {
  await axeTail;
}

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver = ResizeObserverStub;
// jsdom has no visual viewport; Vuetify's overlay positioning reads it.
Object.defineProperty(window, "visualViewport", {
  value: { width: 1024, height: 768, offsetLeft: 0, offsetTop: 0, addEventListener() {}, removeEventListener() {} },
});

export function vuetify() {
  return createVuetify({ components, directives });
}

const mounted: { unmount: () => void }[] = [];

export function mountAttached(component: object, options: Record<string, unknown> = {}) {
  const host = document.createElement("div");
  host.setAttribute("data-app", "true");
  document.body.append(host);
  const wrapper = mount(component, { attachTo: host, ...options });
  mounted.push(wrapper);
  return wrapper;
}

/** Change props of a `mountAttached` wrapper: it takes any component, so its own `setProps` knows no prop names. */
export async function setProps(wrapper: object, props: Record<string, unknown>): Promise<void> {
  await (wrapper as { setProps: (props: Record<string, unknown>) => Promise<void> }).setProps(props);
}

/** Unmount everything `mountAttached` mounted (component listeners on `window` go with it) and clear the page. */
export function cleanup(): void {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = "";
}

/** axe over the open dialog (its tooltips included: they carry an accessible name, see `tests/dialogBehavior.test.ts`). */
export const dialogAxeContext = { include: [["[role=dialog]"]] };
