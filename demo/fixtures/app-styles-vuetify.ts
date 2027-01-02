// Vuetify with its styles, loaded only by the variant of the test page that has it.
import { createVuetify } from "vuetify";
import "vuetify/styles";

import "../../src/vuetify.css";

export const vuetify = createVuetify({ theme: { defaultTheme: "light" } });
