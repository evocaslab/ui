// A test page for e2e/app-styles.spec.ts, which builds it by itself: as an entry of the demo's build it would split the
// demo's CSS into other chunks and change their order. `?vuetify=0` mounts the parts in an app without Vuetify.
import { createApp } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import "../../src/base.css";
import "../../src/focus.css";
import AppStylesParts from "./AppStylesParts.vue";

// No top-level await: a chunk loaded here imports Vue from this one and would wait for it for ever.
async function mount(): Promise<void> {
  const app = createApp(AppStylesParts);
  // The list keeps its search and sort in the address.
  app.use(createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: AppStylesParts }] }));
  if (new URLSearchParams(location.search).get("vuetify") !== "0") {
    const { vuetify } = await import("./app-styles-vuetify");
    app.use(vuetify);
  }
  app.mount("#app");
}

void mount();
