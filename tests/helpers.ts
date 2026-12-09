import { mount } from "@vue/test-utils";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";

// A mounted fragment is not a page: the page-level landmark rule does not apply to it.
export const axeOptions = { rules: { region: { enabled: false } } };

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

/** Unmount everything `mountAttached` mounted (component listeners on `window` go with it) and clear the page. */
export function cleanup(): void {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = "";
}

/** axe over the open dialog (its tooltips included: they carry an accessible name, see `tests/dialogBehavior.test.ts`). */
export const dialogAxeContext = { include: [["[role=dialog]"]] };
