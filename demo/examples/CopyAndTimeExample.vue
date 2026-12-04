<script setup lang="ts">
import { UiCopyButton, UiRelativeTime } from "@evocaslab/ui";

const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000);
const lastWeek = new Date(Date.now() - 7 * 86_400_000);
const longAgo = new Date(Date.now() - 40 * 86_400_000);
</script>

<template>
  <p>
    Invite link <code>https://app.example.com/invite/9f2c</code>
    <UiCopyButton value="https://app.example.com/invite/9f2c" label="the invite link" />
  </p>
  <p>Last sign-in <UiRelativeTime :value="fiveMinutesAgo" /> · created <UiRelativeTime :value="lastWeek" locale="uk" /></p>
<p>
    Older than a week as a short date: <UiRelativeTime :value="longAgo" :absolute-after-days="7" /> · a day-only value:
    <UiRelativeTime value="2026-10-12" :absolute-after-days="7" /> · no value: <UiRelativeTime :value="null" empty="—" />
  </p>
  <p>Exact time in a chosen zone (hover, focus or tap): <UiRelativeTime :value="fiveMinutesAgo" time-zone="Asia/Tokyo" /></p>
</template>
