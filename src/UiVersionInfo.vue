<script setup lang="ts">
import { computed } from "vue";

import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { useNow } from "./shell/relativeTime";
import { useShellText } from "./shell/shellText";
import { versionsDiffer } from "./shell/version";
import type { VersionDetail } from "./shell/version";
import { formatVersionDate } from "./shell/versionDate";

/**
 * Which build runs where: the `page` (the code this tab loaded), the `server` and the `api` revision, each its own row
 * with version, build and date. The API is a separate contract and is never compared with the page. When the page and
 * the server differ the row says so in words ("Differs from the server"), not by colour. A `date` that is an ISO
 * date-time shows with its zone name and age, in `timeZone` (default: the viewer's) and `locale` (default: the page's).
 * `extra` adds the app's own rows (commit, start time, schema) after them. For alerts put `UiUpdatePrompt` or
 * `UiServerOlderNotice` next to it.
 */
const props = defineProps<{
  page?: VersionDetail | undefined;
  server?: VersionDetail | undefined;
  api?: VersionDetail | undefined;
  locale?: string | undefined;
  timeZone?: string | undefined;
  extra?: readonly { label: string; value: string }[] | undefined;
}>();
const now = useNow();
const text = useShellText();

const differs = computed(() => props.page !== undefined && props.server !== undefined && versionsDiffer(props.page, props.server));
const rows = computed(() =>
  [
    { key: "page", label: text.versionPage, detail: props.page },
    { key: "server", label: text.versionServer, detail: props.server },
    { key: "api", label: text.versionApi, detail: props.api },
  ].filter((row): row is { key: string; label: string; detail: VersionDetail } => row.detail !== undefined),
);

function when(date: string | undefined): string | undefined {
  if (date === undefined) return undefined;
  return formatVersionDate(date, { locale: props.locale ?? (document.documentElement.lang || undefined), timeZone: props.timeZone, now: now.value });
}

function summary(detail: VersionDetail): string {
  return [detail.version, detail.build === undefined ? undefined : fmt(text.versionBuild, { n: detail.build }), when(detail.date)]
    .filter((part) => part !== undefined)
    .join(" · ");
}
</script>

<template>
  <section class="ui-version-info" :aria-label="text.versionHeading">
    <dl class="ui-version" :data-differs="differs">
      <div v-for="row in rows" :key="row.key" class="ui-version__row" :data-row="row.key">
        <dt>{{ row.label }}</dt>
        <dd>
          {{ summary(row.detail) }}
          <span v-if="row.key === 'page' && page !== undefined && server !== undefined" class="ui-version__flag">{{
            differs ? text.versionDiffers : text.versionMatches
          }}</span>
        </dd>
      </div>
      <div v-for="(row, i) in extra ?? []" :key="row.label" class="ui-version__row" :data-row="`extra-${i}`">
        <dt>{{ row.label }}</dt>
        <dd>{{ row.value }}</dd>
      </div>
    </dl>
  </section>
</template>
