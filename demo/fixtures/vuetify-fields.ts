// A test page (not part of the public site) with one Vuetify field of every kind, for the focus ring specs: jsdom has
// no cascade, so how many frames a focused field draws is only seen in a browser.
// `?css=base` styles it with base.css alone instead of focus.css, `?theme=dark` turns on the dark theme.
import { createApp, h, type Component } from "vue";
import { createVuetify } from "vuetify";
import { VApp, VAutocomplete, VCombobox, VContainer, VMain, VSelect, VTextarea, VTextField } from "vuetify/components";
import "vuetify/styles";

const params = new URLSearchParams(location.search);
const css = params.get("css");
if (css === "base") await import("../../src/base.css");
else if (css !== "none") await import("../../src/focus.css");
await import("../../src/vuetify.css");

// Typed as plain components: h() has no overload for the union of five Vuetify field types.
const fields: Record<string, Component> = { text: VTextField, select: VSelect, autocomplete: VAutocomplete, combobox: VCombobox, textarea: VTextarea };
const items = ["Ada", "Grace"];

const app = createApp({
  render: () =>
    h(VApp, null, () =>
      h(VMain, null, () =>
        h(VContainer, null, () =>
          (["outlined", "filled", "underlined", "solo"] as const).flatMap((variant) =>
            Object.entries(fields).map(([name, field]) =>
              // A wrapper carries the test id: not every component passes attributes to its root.
              h("div", { "data-field": `${variant}-${name}` }, [h(field, { variant, label: `${variant} ${name}`, items })]),
            ),
          ),
        ),
      ),
    ),
});
app.use(createVuetify({ theme: { defaultTheme: params.get("theme") === "dark" ? "dark" : "light" } })).mount("#app");
