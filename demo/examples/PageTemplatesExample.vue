<script setup lang="ts">
import { ref } from "vue";

import { UiPageDashboard, UiPageDetail, UiPageForm, UiPageList, UiPageSettings } from "@evocaslab/ui";
import type { PageDetailStatus } from "@evocaslab/ui";

const kinds = ["list", "detail", "form", "dashboard", "settings"] as const;
const states: readonly PageDetailStatus[] = ["ready", "loading", "empty", "error", "gone"];
const kind = ref<(typeof kinds)[number]>("list");
const status = ref<PageDetailStatus>("ready");
const busy = ref(false);
const crumbs = [{ label: "Home", to: "/" }, { label: "Reports" }];
const sections = [
  { id: "profile", label: "Profile", description: "Shown to your team." },
  { id: "alerts", label: "Alerts" },
];
// The pages that have no `gone` state show an error-free ready page instead.
const noGone = () => (status.value === "gone" ? "ready" : status.value);
</script>

<template>
  <div role="group" aria-label="Template">
    <button v-for="k in kinds" :key="k" type="button" :aria-pressed="kind === k" @click="kind = k">{{ k }}</button>
  </div>
  <div role="group" aria-label="Status">
    <button v-for="s in states" :key="s" type="button" :aria-pressed="status === s" @click="status = s">{{ s }}</button>
  </div>
  <label><input v-model="busy" type="checkbox" /> form is busy</label>

  <UiPageList v-if="kind === 'list'" title="Reports" :crumbs="crumbs" :status="noGone()" name="reports" error="The server did not answer." @retry="status = 'ready'">
    <template #toolbar><input class="demo-input" aria-label="Search" placeholder="Search" /></template>
    <ul><li>Report 1</li><li>Report 2</li></ul>
    <template #footer>Showing 2 of 2 reports</template>
  </UiPageList>

  <UiPageDetail v-else-if="kind === 'detail'" title="Report 7" :crumbs="crumbs" :status="status" name="report" @retry="status = 'ready'">
    <template #actions><button type="button">Edit</button></template>
    <p>The record.</p>
    <template #aside><p>Created by Alex, 3 days ago.</p></template>
    <template #gone><p>Report 7 was deleted. <a href="/reports">Back to reports</a></p></template>
  </UiPageDetail>

  <UiPageForm v-else-if="kind === 'form'" title="Edit report" :crumbs="crumbs" :status="status" :busy="busy" @submit="busy = true" @retry="status = 'ready'">
    <label>Name <input class="demo-input" name="name" /></label>
    <template #actions-bar="{ busy: working }">
      <button type="button" :disabled="working">Cancel</button>
      <button type="submit" :disabled="working">{{ working ? "Saving" : "Save" }}</button>
    </template>
  </UiPageForm>

  <UiPageDashboard v-else-if="kind === 'dashboard'" title="Overview" :status="noGone()" @retry="status = 'ready'">
    <article v-for="n in 4" :key="n"><h2>Widget {{ n }}</h2><p>{{ n * 12 }}</p></article>
  </UiPageDashboard>

  <UiPageSettings v-else title="Settings" :sections="sections" :status="noGone()" @retry="status = 'ready'">
    <template #section-profile><label>Display name <input class="demo-input" name="display" /></label></template>
    <template #section-alerts><label><input type="checkbox" /> Email me</label></template>
  </UiPageSettings>
</template>
