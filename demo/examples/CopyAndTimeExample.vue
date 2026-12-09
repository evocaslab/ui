<script setup lang="ts">
import { UiCopyButton, UiRelativeTime } from "@evocaslab/ui";

const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000);
const lastWeek = new Date(Date.now() - 7 * 86_400_000);
const longAgo = new Date(Date.now() - 40 * 86_400_000);
const report = (): string => `Report built at ${new Date().toISOString()}`;
const broken = (): Promise<string> => Promise.reject(new Error("The report is not ready"));
</script>

<template>
  <p>
    Invite link <code>https://app.example.com/invite/9f2c</code>
    <UiCopyButton value="https://app.example.com/invite/9f2c" label="the invite link" />
  </p>
  <p>
    Words next to the icon, the value built on click:
    <UiCopyButton :value="report" label="the report" text="Copy report" />
  </p>
  <p>
    A failure that can be seen (this value always fails):
    <UiCopyButton :value="broken" label="the broken report" text="Copy" show-error />
  </p>
  <p>Last sign-in <UiRelativeTime :value="fiveMinutesAgo" /> · created <UiRelativeTime :value="lastWeek" locale="uk" /></p>
<p>
    Older than a week as a short date: <UiRelativeTime :value="longAgo" :absolute-after-days="7" /> · a day-only value:
    <UiRelativeTime value="2026-10-12" :absolute-after-days="7" /> · no value: <UiRelativeTime :value="null" empty="—" />
  </p>
  <p>Exact time in a chosen zone (hover, focus or tap): <UiRelativeTime :value="fiveMinutesAgo" time-zone="Asia/Tokyo" /></p>
</template>
