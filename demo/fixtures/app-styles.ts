// A test page (not part of the public site) for e2e/app-styles.spec.ts. `?vuetify=0` mounts the parts in an app
// without Vuetify.
import { createApp } from "vue";

import "../../src/base.css";
import "../../src/focus.css";
import AppStylesParts from "./AppStylesParts.vue";

const app = createApp(AppStylesParts);
if (new URLSearchParams(location.search).get("vuetify") !== "0") {
  await import("vuetify/styles");
  await import("../../src/vuetify.css");
  const { createVuetify } = await import("vuetify");
  app.use(createVuetify({ theme: { defaultTheme: "light" } }));
}
app.mount("#app");
