// A test page (not part of the public site) for e2e/app-styles.spec.ts. `?vuetify=0` mounts the parts in an app
// without Vuetify.
import { createApp } from "vue";

import "../../src/base.css";
import "../../src/focus.css";
import AppStylesParts from "./AppStylesParts.vue";

// No top-level await: a chunk loaded here imports Vue from this one and would wait for it for ever.
async function mount(): Promise<void> {
  const app = createApp(AppStylesParts);
  if (new URLSearchParams(location.search).get("vuetify") !== "0") {
    const { vuetify } = await import("./app-styles-vuetify");
    app.use(vuetify);
  }
  app.mount("#app");
}

void mount();
