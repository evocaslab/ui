import "@mdi/font/css/materialdesignicons.css";
import "../../src/focus.css";
import "../../src/scrollbar.css";
import { createApp } from "vue";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";
import "vuetify/styles";
// The site wears this library's own kit, by the two imports "Use your brand" documents.
import "../../brand/generated/tokens.css";
import "../../src/brandforge.css";

import { siteThemes } from "../vuetifyTheme";
import App from "./App.vue";
import { createDemoRouter } from "./router";

const vuetify = createVuetify({ components, directives, theme: { defaultTheme: "light", themes: siteThemes } });

createApp(App).use(createDemoRouter()).use(vuetify).mount("#app");
