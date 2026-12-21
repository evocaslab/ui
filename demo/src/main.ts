import "@mdi/font/css/materialdesignicons.css";
import "../../src/focus.css";
import "../../src/scrollbar.css";
import { createApp } from "vue";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";
import "vuetify/styles";

import App from "./App.vue";
import { createDemoRouter } from "./router";

const vuetify = createVuetify({ components, directives, theme: { defaultTheme: "light" } });

createApp(App).use(createDemoRouter()).use(vuetify).mount("#app");
