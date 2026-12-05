<script setup lang="ts">
import { computed, getCurrentScope, onScopeDispose, ref } from "vue";

import "./aboutPanel.css";
import "./shell/shell.css";
import { buildAboutDiagnostics, type AboutRow } from "./shell/aboutDiagnostics";
import { copyText } from "./shell/clipboard";
import { buildProblemReport, type ProblemReportSource } from "./shell/problemReport";
import { useShellText } from "./shell/shellText";
import type { VersionDetail } from "./shell/version";
import UiVersionInfo from "./UiVersionInfo.vue";

/**
 * The content of "About this app", for the dialog and for an optional `/about` page: a brand header (the `logo` slot or
 * `logoSrc`, the name, `tagline` and `mission`), the version rows (`page`, `server`, `api`) and "Copy diagnostic info",
 * which copies the rows as plain text. `detail="basic"` (everyone, enough for a bug report) shows the versions only;
 * `detail="full"` (staff) adds the `rows` the app passes (environment, host, uptime ...). An `animated` logo plays once
 * when the panel opens (keep it under 5 s) and can be replayed with a button; under `prefers-reduced-motion` the
 * `stillSrc` frame (else `logoSrc`, whose own CSS holds the still) is shown and there is no replay button. Actions of
 * the app (What's new, links) go in the `actions` slot. `reportable` (the app passes
 * `problemReportAvailable({ submit, issueUrl })`) shows a "Report a problem" button that emits `report`; the app then
 * opens `UiProblemReport`. With a report `source` "Copy diagnostic info" copies `buildProblemReport(source).text` (the
 * versions, page, browser and the recent errors, secrets redacted) in place of the version rows.
 */
const props = withDefaults(
  defineProps<{
    brand: { name: string; tagline?: string | undefined; mission?: string | undefined };
    logoSrc?: string | undefined;
    stillSrc?: string | undefined;
    animated?: boolean;
    detail?: "basic" | "full";
    page?: VersionDetail | undefined;
    server?: VersionDetail | undefined;
    api?: VersionDetail | undefined;
    rows?: readonly AboutRow[] | undefined;
    reportable?: boolean;
    source?: ProblemReportSource | undefined;
  }>(),
  { logoSrc: undefined, stillSrc: undefined, animated: false, detail: "basic", page: undefined, server: undefined, api: undefined, rows: undefined, reportable: false, source: undefined },
);
const emit = defineEmits<{ report: [] }>();
const text = useShellText();

const reduced = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const plays = ref(0);
const src = computed(() => {
  if (props.logoSrc === undefined) return undefined;
  if (reduced) return props.stillSrc ?? props.logoSrc;
  return props.animated && plays.value > 0 ? `${props.logoSrc}?play=${plays.value}` : props.logoSrc;
});
const canReplay = computed(() => props.animated && !reduced && props.logoSrc !== undefined);

const diagnostics = computed(() =>
  buildAboutDiagnostics({
    name: props.brand.name,
    page: props.page,
    server: props.server,
    api: props.api,
    rows: props.rows,
    detail: props.detail,
    labels: { page: text.versionPage, server: text.versionServer, api: text.versionApi },
  }),
);

const status = ref("");
let timer: ReturnType<typeof setTimeout> | undefined;
async function copy(): Promise<void> {
  const copied = await copyText(props.source === undefined ? diagnostics.value : buildProblemReport(props.source).text);
  status.value = copied ? text.copied : text.copyFailed;
  clearTimeout(timer);
  timer = setTimeout(() => void (status.value = ""), 3000);
}
if (getCurrentScope() !== undefined) onScopeDispose(() => clearTimeout(timer));
</script>

<template>
  <div class="ui-about" :data-detail="detail">
    <header class="ui-about__brand">
      <span class="ui-about__logo" aria-hidden="true">
        <slot name="logo"><img v-if="src !== undefined" :key="src" :src="src" alt="" data-testid="about-logo" /></slot>
      </span>
      <h2 class="ui-about__name">{{ brand.name }}</h2>
      <p v-if="brand.tagline !== undefined" class="ui-about__tagline">{{ brand.tagline }}</p>
      <p v-if="brand.mission !== undefined" class="ui-about__mission">{{ brand.mission }}</p>
      <button v-if="canReplay" type="button" class="ui-about__replay" data-testid="about-replay" @click="plays += 1">{{ text.aboutReplay }}</button>
    </header>
    <UiVersionInfo v-if="page !== undefined || server !== undefined || api !== undefined" :page="page" :server="server" :api="api" />
    <section v-if="detail === 'full' && rows !== undefined && rows.length > 0" class="ui-about__staff" :aria-label="text.aboutStaff" data-testid="about-staff">
      <dl class="ui-version">
        <div v-for="row in rows" :key="row.label" class="ui-version__row">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>
    </section>
    <div class="ui-about__actions">
      <button v-if="reportable" type="button" class="ui-about__report" data-testid="about-report" @click="emit('report')">{{ text.problemTitle }}</button>
      <button type="button" class="ui-about__copy" data-testid="about-copy" @click="copy">{{ text.aboutCopy }}</button>
      <slot name="actions" />
      <span class="ui-sr" role="status">{{ status }}</span>
    </div>
  </div>
</template>
