<script setup lang="ts">
import { nextTick, ref } from "vue";

import { useDialogConfig } from "./dialogs/dialogText";
import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import UiAboutPanel from "./UiAboutPanel.vue";
import UiVersionInfo from "./UiVersionInfo.vue";
import type { ChangelogEntry } from "./shell/changelog";
import type { AboutRow } from "./shell/aboutDiagnostics";
import type { ProblemReportSource } from "./shell/problemReport";
import { useShellText } from "./shell/shellText";
import type { VersionDetail } from "./shell/version";

/**
 * "About this app": a dialog with a title, the build rows of `UiVersionInfo` (`page`, `server`, `api`) and a Close
 * button that has the focus. The app's own part goes in slots: `title` (default: the "About" text, e.g. a brand
 * mark), `default` (below the versions: links, licences, a reload notice). With a `brand`, `logo` replaces the
 * `logoSrc` image (an inline, animated mark) and `actions` sits beside the panel's buttons.
 */
defineProps<{
  /** With a `brand` the dialog shows `UiAboutPanel` (brand header, versions, copy) in place of the bare version rows. */
  brand?: { name: string; tagline?: string | undefined; mission?: string | undefined } | undefined;
  logoSrc?: string | undefined;
  stillSrc?: string | undefined;
  animated?: boolean | undefined;
  detail?: "basic" | "full" | undefined;
  rows?: readonly AboutRow[] | undefined;
  title?: string | undefined;
  icon?: string | undefined;
  page?: VersionDetail | undefined;
  server?: VersionDetail | undefined;
  api?: VersionDetail | undefined;
  /** `problemReportAvailable({ submit, issueUrl })`: shows "Report a problem" in the panel (it emits `report`). */
  reportable?: boolean | undefined;
  source?: ProblemReportSource | undefined;
  /** See `UiAboutPanel`: the changelog entries and the key that remembers the last seen version. */
  changelog?: readonly ChangelogEntry[] | undefined;
  appId?: string | undefined;
  /** Zone of the version dates; without it the viewer's own. */
  timeZone?: string | undefined;
}>();
const emit = defineEmits<{ report: [] }>();
const open = defineModel<boolean>({ required: true });
const text = useShellText();
const { icons } = useDialogConfig();
const close = ref<{ $el: HTMLElement } | null>(null);

// The HTML `autofocus` attribute is ignored for an element added after page load: focus Close once the dialog is in.
function focusClose(): void {
  void nextTick(() => close.value?.$el.focus());
}
</script>

<template>
  <MovableDialog v-model="open" name="about" :expandable="false" max-width="520" @after-enter="focusClose">
    <v-card data-testid="about-dialog">
      <DialogTitle :icon="icon ?? icons.info" icon-color="info">
        <slot name="title">{{ title ?? text.aboutTitle }}</slot>
      </DialogTitle>
      <v-card-text>
        <UiAboutPanel
          v-if="brand !== undefined"
          :brand="brand"
          :logo-src="logoSrc"
          :still-src="stillSrc"
          :animated="animated ?? false"
          :detail="detail ?? 'basic'"
          :rows="rows"
          :page="page"
          :server="server"
          :api="api"
          :reportable="reportable ?? false"
          :source="source"
          :changelog="changelog"
          :app-id="appId"
          :time-zone="timeZone"
          @report="emit('report')"
        >
          <template v-if="$slots['logo']" #logo><slot name="logo" /></template>
          <template #actions><slot name="actions" /></template>
        </UiAboutPanel>
        <UiVersionInfo v-else-if="page !== undefined || server !== undefined || api !== undefined" :page="page" :server="server" :api="api" :time-zone="timeZone" />
        <slot />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn ref="close" data-testid="about-close" @click="open = false">{{ text.close }}</v-btn>
      </v-card-actions>
    </v-card>
  </MovableDialog>
</template>
