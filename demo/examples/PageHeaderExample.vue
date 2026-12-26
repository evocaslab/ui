<script setup lang="ts">
import { ref } from "vue";

import { PAGE_TEXT_UK, UiPageHeader, usePageTitle } from "@evocaslab/ui";

const crumbs = [{ label: "Home", to: "/" }, { label: "Reports", to: "/reports" }, { label: "Weekly report" }];
const help = {
  summary: "A weekly report is compiled from the daily ones. Close this panel: the page remembers it.",
  href: "https://example.com/docs/reports",
};
const where = ref("(click a crumb)");
const title = ref("Weekly report");
// The tab title follows the page; the app name is the suffix.
usePageTitle(title, { suffix: "Demo app" });
// A list of parts (most specific first) with a separator, an attention count and a loading flag works too:
// usePageTitle(() => [item.value?.name, "Reports"], { suffix: "Demo app", separator: " · ", count: unanswered, loading: pending });
</script>

<template>
  <UiPageHeader
    :title="title"
    subtitle="Week 44, compiled today"
    :crumbs="crumbs"
    :help="help"
    help-key="demo.report"
    @navigate="(crumb) => (where = crumb.to ?? '')"
  >
    <template #actions><button type="button" style="margin: 0" @click="title = title + '!'">Rename</button></template>
  </UiPageHeader>
  <p>Navigated to: {{ where }}. The browser tab title is now "{{ title }} – Demo app".</p>
  <!-- Ukrainian header and save texts: `app.provide(uiPageConfigKey, { text: PAGE_TEXT_UK })`. -->
  <p lang="uk">{{ PAGE_TEXT_UK.breadcrumbs }} · {{ PAGE_TEXT_UK.saved }}</p>
</template>
