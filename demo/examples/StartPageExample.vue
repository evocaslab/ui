<script setup lang="ts">
import { ref } from "vue";
import { decodeStartPage, startPageTarget, UiSetAsStartPage, UiStartPageSetting } from "@evocaslab/ui";

const choices = [
  { id: "records", label: "Records" },
  { id: "calendar", label: "Calendar" },
  { id: "reports", label: "Reports", disabled: true },
];
const start = ref("calendar");
// An app stores this per user on the server; the demo only keeps it in memory.
const save = (): Promise<void> => Promise.resolve();
// The calendar page and its filters; only `status` and `owner` count as part of the page.
const calendarQuery = { status: "open", owner: "me", scroll: "120" };
const saveStart = (value: string | null): void => {
  start.value = value ?? "records";
};
const root = () => startPageTarget({ path: "/" }, { saved: start.value, choices, fallback: "records" });
const deepLink = () => startPageTarget({ path: "/", query: { redirect: "/records/7" } }, { saved: start.value, choices, fallback: "records" });
</script>

<template>
  <div style="margin-block-end: 0.75rem">
    <UiStartPageSetting
      v-model="start"
      label="Start page"
      hint="The page that opens after login without a link to a record."
      :choices="choices"
      :save="save"
    />
  </div>
  <UiSetAsStartPage
    page="calendar"
    :saved="start"
    :query="calendarQuery"
    :query-keys="['status', 'owner']"
    label="Make this my start page"
    active-label="This is your start page"
    :save="saveStart"
  />
  <p>Saved: {{ start }} (filters: {{ JSON.stringify(decodeStartPage(start, ["status", "owner"])?.query) }}).</p>
  <p>Opening the app root goes to: {{ root() }}. A return-to link goes to: {{ deepLink() ?? "the link itself" }}.</p>
</template>
