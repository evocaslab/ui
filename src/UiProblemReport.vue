<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from "vue";

import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import "./dialogActions.css";
import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { copyText } from "./shell/clipboard";
import {
  buildProblemReport,
  issueLink,
  problemReportFields,
  redactSecrets,
  tickedErrors,
  type ProblemReport,
  type ProblemReportSource,
} from "./shell/problemReport";
import { useShellText } from "./shell/shellText";

/**
 * "Report a problem": a dialog that prefills what a fixer needs (version, page, user, browser, viewport, language,
 * time zone, time, and the recent `source.errors`) from `source`, and lets the user write "What happened?" and "What
 * did you expect?", see every prefilled field in a disclosure and untick any of them; errors are tick boxes, off
 * unless the app marks one `ticked`. Secret-looking values are redacted before they are shown. The library never
 * posts: `submit(report)` is the app's callback (resolve `{ id?, url? }`, reject on failure; a failure keeps the
 * dialog and the text and shows an alert). Without `submit` the dialog offers "Copy as text" and, with `issueUrl`, a
 * link to a prefilled new issue (`title` and `body` query parameters; a long report is cut and the dialog says so).
 * Show the entry button only when `problemReportAvailable({ submit, issueUrl })` is true. Emits `sent` with the
 * `submit` result. `v-model` is open; `title` overrides the "Report a problem" text.
 */
const props = withDefaults(
  defineProps<{
    source: ProblemReportSource;
    submit?: ((report: ProblemReport) => Promise<{ id?: string | undefined; url?: string | undefined } | undefined>) | undefined;
    issueUrl?: string | undefined;
    title?: string | undefined;
  }>(),
  { submit: undefined, issueUrl: undefined, title: undefined },
);
// Material Design Icons bug-outline (Apache-2.0), inlined so the title needs no icon font.
const BUG_ICON =
  "M20,8H17.19C16.74,7.2 16.12,6.5 15.37,6L17,4.41L15.59,3L13.42,5.17C12.96,5.06 12.5,5 12,5C11.5,5 11.04,5.06 10.59,5.17L8.41,3L7,4.41L8.62,6C7.88,6.5 7.26,7.21 6.81,8H4V10H6.09C6.04,10.33 6,10.66 6,11V12H4V14H6V15C6,15.34 6.04,15.67 6.09,16H4V18H6.81C7.85,19.79 9.78,21 12,21C14.22,21 16.15,19.79 17.19,18H20V16H17.91C17.96,15.67 18,15.34 18,15V14H20V12H18V11C18,10.66 17.96,10.33 17.91,10H20V8M16,15A4,4 0 0,1 12,19A4,4 0 0,1 8,15V11A4,4 0 0,1 12,7A4,4 0 0,1 16,11V15M14,10V12H10V10H14M10,14H14V16H10V14Z";
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ sent: [result: { id?: string | undefined; url?: string | undefined } | undefined] }>();
const text = useShellText();
const happened = ref("");
const expected = ref("");
const omit = ref<string[]>([]);
const picked = ref<number[]>([]);
const required = ref(false);
const busy = ref(false);
const failed = ref(false);
const sent = ref<{ id?: string | undefined; url?: string | undefined } | undefined>(undefined);
const done = ref(false);
const status = ref("");
const happenedField = ref<{ $el: HTMLElement } | null>(null);
const errorId = useId();

const fields = computed(() => problemReportFields(props.source));
const errors = computed(() => props.source.errors ?? []);
const report = computed(() => buildProblemReport(props.source, { omit: omit.value, errors: picked.value, happened: happened.value, expected: expected.value }));
const link = computed(() => (props.issueUrl === undefined ? undefined : issueLink(props.issueUrl, { title: props.title ?? text.problemTitle, body: report.value.text })));

watch(
  open,
  (value) => {
    if (!value) return;
    happened.value = "";
    expected.value = "";
    omit.value = [];
    picked.value = tickedErrors(props.source);
    required.value = false;
    busy.value = false;
    failed.value = false;
    done.value = false;
    sent.value = undefined;
    status.value = "";
  },
  { immediate: true },
);

// The persistent dialog asks to close on Escape; while the report is being sent it stays.
function onDialog(value: boolean): void {
  if (value || !busy.value) open.value = value;
}

function focusFirst(): void {
  void nextTick(() => happenedField.value?.$el.querySelector("textarea")?.focus());
}

function toggleField(key: string, on: boolean): void {
  omit.value = on ? omit.value.filter((entry) => entry !== key) : [...omit.value, key];
}

function toggleError(index: number, on: boolean): void {
  picked.value = on ? [...picked.value, index].sort((a, b) => a - b) : picked.value.filter((entry) => entry !== index);
}

async function copy(): Promise<void> {
  status.value = (await copyText(report.value.text)) ? text.copied : text.copyFailed;
}

async function send(): Promise<void> {
  if (props.submit === undefined || busy.value) return;
  required.value = happened.value.trim() === "";
  if (required.value) {
    void nextTick(() => happenedField.value?.$el.querySelector("textarea")?.focus());
    return;
  }
  busy.value = true;
  failed.value = false;
  try {
    const result = await props.submit(report.value);
    sent.value = result;
    done.value = true;
    emit("sent", result);
  } catch {
    failed.value = true;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <MovableDialog :model-value="open" @update:model-value="onDialog" name="problem-report" :expandable="false" max-width="560" :persistent="busy" @after-enter="focusFirst">
    <v-card data-testid="problem-report">
      <DialogTitle :icon="BUG_ICON" icon-color="primary">{{ title ?? text.problemTitle }}</DialogTitle>
      <form :aria-busy="busy" novalidate @submit.prevent="send">
        <v-card-text>
          <div v-if="done" class="ui-problem__done" role="status" data-testid="problem-sent">
            <p>{{ text.problemSent }}</p>
            <p v-if="sent?.id !== undefined">
              {{ fmt(text.problemReference, { n: sent.id }) }}
            </p>
            <p v-if="sent?.url !== undefined"><a :href="sent.url" target="_blank" rel="noopener noreferrer">{{ sent.url }}</a></p>
          </div>
          <template v-else>
            <v-textarea
              ref="happenedField"
              v-model="happened"
              :label="text.problemHappened"
              :error-messages="required ? [text.problemRequired] : []"
              :disabled="busy"
              rows="3"
              auto-grow
              variant="outlined"
              density="comfortable"
              data-testid="problem-happened"
              @update:model-value="required = false"
            />
            <v-textarea
              v-model="expected"
              :label="text.problemExpected"
              :disabled="busy"
              rows="2"
              auto-grow
              variant="outlined"
              density="comfortable"
              data-testid="problem-expected"
            />
            <details class="ui-problem__details">
              <summary>{{ text.problemDetails }}</summary>
              <ul class="ui-problem__list">
                <li v-for="field in fields" :key="field.key">
                  <label class="ui-problem__row">
                    <input type="checkbox" :checked="!omit.includes(field.key)" :disabled="busy" :data-field="field.key" @change="toggleField(field.key, ($event.target as HTMLInputElement).checked)" />
                    <span><strong>{{ field.label }}:</strong> <span class="ui-problem__value">{{ field.value }}</span></span>
                  </label>
                </li>
              </ul>
              <template v-if="errors.length > 0">
                <p class="ui-problem__heading">{{ text.problemErrors }}</p>
                <ul class="ui-problem__list">
                  <li v-for="(error, index) in errors" :key="index">
                    <label class="ui-problem__row">
                      <input type="checkbox" :checked="picked.includes(index)" :disabled="busy" :data-error="index" @change="toggleError(index, ($event.target as HTMLInputElement).checked)" />
                      <span class="ui-problem__value">{{ redactSecrets(error.message) }}</span>
                    </label>
                  </li>
                </ul>
              </template>
            </details>
            <p v-if="link?.cut === true && submit === undefined" class="ui-problem__note" data-testid="problem-cut">{{ text.problemCut }}</p>
            <p v-if="failed" :id="errorId" class="ui-problem__error" role="alert" data-testid="problem-failed">{{ text.problemFailed }}</p>
          </template>
          <p class="ui-problem__note" role="status">{{ busy ? text.problemSending : status }}</p>
        </v-card-text>
        <v-card-actions class="ui-dialog-actions">
          <v-spacer />
          <template v-if="!done">
            <v-btn type="button" :disabled="busy" data-testid="problem-copy" @click="copy">{{ text.problemCopy }}</v-btn>
            <v-btn v-if="link !== undefined && submit === undefined" :href="link.url" target="_blank" rel="noopener noreferrer" data-testid="problem-issue">{{ text.problemOpenIssue }}</v-btn>
          </template>
          <v-btn type="button" :disabled="busy" data-testid="problem-close" @click="open = false">{{ text.close }}</v-btn>
          <v-btn v-if="submit !== undefined && !done" type="submit" variant="flat" color="primary" :loading="busy" data-testid="problem-send">{{ text.problemSend }}</v-btn>
        </v-card-actions>
      </form>
    </v-card>
  </MovableDialog>
</template>
