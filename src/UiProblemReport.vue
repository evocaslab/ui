<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";

import "./shell/shell.css";
import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import { copyText } from "./shell/clipboard";
import {
  assembleReport,
  buildProblemReport,
  issueLink,
  type ProblemReportField,
  type ProblemReportOptions,
  type ProblemReportReceipt,
  type ProblemReportSubmit,
} from "./shell/problemReport";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * "Report a problem": a dialog (`v-model`) with two questions ("What happened?", "What did you expect?") and a list
 * of prefilled details the user sees and can untick: app and version, the page (only the query keys in
 * `report.page.allowedKeys`), user, browser, viewport, language, time zone, time and, off by default, recent errors
 * (`report.errors`). Secret-looking values are replaced by `[redacted]`; the email is sent only when `report.user.email`
 * is given. The library never posts: `submit(report)` is the app's callback and may return an id and a link; a rejection
 * is shown as "could not send" and the user can try again. Without `submit` the dialog offers "Copy as text", and, with
 * `issueUrl` (a new-issue address such as GitHub's), a link with the report in `title` and `body`; a long body is cut
 * and the dialog says so. Show an entry point only when `canReportProblem(submit, issueUrl)` is true. The text comes
 * from `uiShellConfigKey` (`reportTitle` ...); `report.labels` renames a detail.
 */
const props = withDefaults(
  defineProps<{
    report?: ProblemReportOptions | undefined;
    submit?: ProblemReportSubmit | undefined;
    issueUrl?: string | undefined;
    /** Starting text of "What happened?" (a recent error the user came from). */
    initialWhat?: string | undefined;
  }>(),
  { report: undefined, submit: undefined, issueUrl: undefined, initialWhat: undefined },
);
const open = defineModel<boolean>({ required: true });
const text = useShellText();
const id = useId();

const what = ref("");
const expected = ref("");
const fields = ref<ProblemReportField[]>([]);
const state = ref<"idle" | "sending" | "sent" | "failed">("idle");
const receipt = ref<ProblemReportReceipt | undefined>();
const copied = ref<"" | "yes" | "no">("");
const missing = ref(false);

// Each opening starts fresh: the details are read again (the page and the time changed since last time).
watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    what.value = props.initialWhat ?? "";
    expected.value = "";
    fields.value = buildProblemReport(props.report);
    state.value = "idle";
    receipt.value = undefined;
    copied.value = "";
    missing.value = false;
  },
  { immediate: true },
);

const title = computed(() => props.report?.title ?? text.reportTitle);
const report = computed(() => assembleReport({ title: title.value, what: what.value, expected: expected.value }, fields.value));
const link = computed(() => (props.issueUrl === undefined ? undefined : issueLink(props.issueUrl, { title: title.value, body: report.value.text })));

async function send(): Promise<void> {
  if (props.submit === undefined || state.value === "sending") return;
  if (what.value.trim() === "") {
    missing.value = true;
    return;
  }
  missing.value = false;
  state.value = "sending";
  try {
    receipt.value = await props.submit(report.value);
    state.value = "sent";
  } catch {
    state.value = "failed";
  }
}

async function copy(): Promise<void> {
  copied.value = (await copyText(report.value.text)) ? "yes" : "no";
}
</script>

<template>
  <MovableDialog v-model="open" name="problem-report" :expandable="false" max-width="560">
    <v-card data-testid="problem-report">
      <DialogTitle icon="mdi-bug-outline" icon-color="warning">{{ title }}</DialogTitle>
      <v-card-text>
        <p class="ui-report__intro">{{ text.reportIntro }}</p>
        <div class="ui-report__field">
          <label :for="`${id}-what`">{{ text.reportWhat }}</label>
          <textarea
            :id="`${id}-what`"
            v-model="what"
            rows="4"
            data-testid="report-what"
            :aria-invalid="missing"
            :aria-describedby="missing ? `${id}-need` : undefined"
          />
          <p v-if="missing" :id="`${id}-need`" class="ui-report__error" role="alert">{{ text.reportNeedWhat }}</p>
        </div>
        <div class="ui-report__field">
          <label :for="`${id}-expected`">{{ text.reportExpected }}</label>
          <textarea :id="`${id}-expected`" v-model="expected" rows="3" data-testid="report-expected" />
        </div>
        <details class="ui-report__details" open>
          <summary>{{ text.reportDetails }}</summary>
          <ul class="ui-report__list" :aria-label="text.reportFields">
            <li v-for="field in fields" :key="field.key">
              <label>
                <input v-model="field.included" type="checkbox" :data-testid="`report-field-${field.key}`" />
                <span class="ui-sr">{{ fmt(text.reportInclude, { n: field.label }) }}</span>
                <span aria-hidden="true" class="ui-report__label">{{ field.label }}</span>
              </label>
              <span class="ui-report__value">{{ field.value }}</span>
            </li>
          </ul>
        </details>
        <p v-if="state === 'sending'" role="status" data-testid="report-status">{{ text.reportSending }}</p>
        <p v-else-if="state === 'sent'" role="status" data-testid="report-status">
          {{ receipt?.id === undefined ? text.reportSent : fmt(text.reportSentId, { n: receipt.id }) }}
          <a v-if="receipt?.url !== undefined" :href="receipt.url" target="_blank" rel="noopener noreferrer">{{ text.reportOpenReceipt }} {{ text.opensInNewTab }}</a>
        </p>
        <p v-else-if="state === 'failed'" class="ui-report__error" role="alert" data-testid="report-status">{{ text.reportFailed }}</p>
        <p v-if="copied !== ''" role="status" data-testid="report-copied">{{ copied === "yes" ? text.copied : text.copyFailed }}</p>
        <p v-if="link?.cut === true" data-testid="report-cut">{{ text.reportCut }}</p>
      </v-card-text>
      <v-card-actions>
        <a
          v-if="link !== undefined"
          class="ui-btn"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="report-issue"
        >{{ text.reportOpenIssue }} {{ text.opensInNewTab }}</a>
        <button type="button" class="ui-btn" data-testid="report-copy" @click="copy">{{ text.reportCopy }}</button>
        <v-spacer />
        <v-btn data-testid="report-close" @click="open = false">{{ text.close }}</v-btn>
        <v-btn
          v-if="submit !== undefined"
          color="primary"
          variant="flat"
          :disabled="state === 'sending' || state === 'sent'"
          data-testid="report-send"
          @click="send"
        >{{ text.reportSend }}</v-btn>
      </v-card-actions>
    </v-card>
  </MovableDialog>
</template>
