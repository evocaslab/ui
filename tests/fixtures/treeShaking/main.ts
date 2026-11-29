// Build entry for tests/treeShaking.test.ts: a consumer that imports two small components from the public barrel,
// the way an app does, and mounts them. UiExternalLink takes its CSS from an `import "./shell/shell.css"`; UiTabs from
// its own `<style>` block. Nothing else of the library is used, so a bundler must drop the rest.
import { createApp, h } from "vue";

import { UiExternalLink, UiTabs } from "../../../src/index";

createApp({
  render: () => [
    h(UiExternalLink, { href: "https://example.org" }, () => "Example"),
    h(UiTabs, { label: "Sections", tabs: [{ id: "one", label: "One" }], modelValue: "one" }),
  ],
}).mount("#app");
