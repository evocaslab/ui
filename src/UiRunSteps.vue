<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from "vue";

import "./runSteps.css";
import { ICON_CHECK, ICON_ERROR } from "./activity/icons";
import { UI_ICONS } from "./icons";
import { usePartsText } from "./partsText";
import { fmt } from "./lists/listText";
import { DEFAULT_RUN_STEPS_LABELS, stepDuration, stepTime } from "./runSteps";
import type { RunStep, RunStepState, RunStepsLabels } from "./runSteps";

/**
 * The steps of a run, top to bottom: what ran, what runs, what failed and what is next. Each step shows its name, its
 * state as a word and an icon, and what is known about it in place (duration, time, branch, input, output, cause). A
 * failed step with `retry` gets a Retry button that first says which finished steps will not run again; `retry` is
 * emitted only after that is confirmed, and the app then changes the states. Nothing animates and nothing is announced:
 * pair it with a status line when a run is watched live. Step ids must be unique within the list: they key the rows
 * and name the step in `retry`. For a graph of boxes and arrows use `UiDiagram`.
 */
const props = defineProps<{
  steps: readonly RunStep[];
  labels?: Partial<RunStepsLabels> | undefined;
  locale?: string | undefined;
  /** Writes a step's `time` on the app's own clock (time zone, 12 or 24 hours); the machine form in `<time datetime>` stays. */
  formatTime?: ((time: Date | string | number) => string) | undefined;
}>();
const emit = defineEmits<{ retry: [id: string] }>();

const ICONS: Record<RunStepState, string> = {
  waiting: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z",
  running: "M8 5v14l11-7L8 5Z",
  done: ICON_CHECK,
  failed: ICON_ERROR,
  skipped: "M5 11h14v2H5v-2Z",
  unknown: UI_ICONS.help,
};
// The state comes from an API: anything unrecognised is unknown.
const stateOf = (step: RunStep): RunStepState => (step.state !== undefined && Object.hasOwn(ICONS, step.state) ? step.state : "unknown");

const parts = usePartsText();
const text = computed<RunStepsLabels>(() => ({ ...DEFAULT_RUN_STEPS_LABELS, ...parts.runSteps, ...props.labels }));
// `formatTime` runs inside the computed rows, so a reactive preference it reads redraws them.
function shownTime(value: RunStep["time"]): { iso: string; text: string } | undefined {
  const time = stepTime(value, props.locale);
  if (time === undefined || value === undefined || props.formatTime === undefined) return time;
  return { iso: time.iso, text: props.formatTime(value) };
}

const rows = computed(() =>
  props.steps.map((step) => ({
    step,
    state: stateOf(step),
    duration: stepDuration(step.seconds, props.locale),
    time: shownTime(step.time),
    facts: [
      { key: "input", label: text.value.input, value: step.input },
      { key: "output", label: text.value.output, value: step.output },
      { key: "cause", label: text.value.cause, value: step.cause },
    ].filter((fact) => fact.value !== undefined && fact.value !== ""),
  })),
);

const baseId = useId();
const asking = ref<string | null>(null);
const list = ref<HTMLOListElement | null>(null);

// A step that left "failed" (or lost `retry`) takes its question with it, so a later failure starts at Retry again.
// Focus inside the question goes to the step's row instead of falling to the page; focus elsewhere stays.
watch(
  () => props.steps.some((step) => step.id === asking.value && step.state === "failed" && step.retry === true),
  async (open) => {
    if (open || asking.value === null) return;
    const question = list.value?.querySelector<HTMLElement>(".ui-run-steps__ask");
    const item = question?.closest<HTMLElement>(".ui-run-steps__item");
    const hadFocus = question?.contains(document.activeElement) === true;
    asking.value = null;
    await nextTick();
    if (hadFocus && item?.isConnected === true) item.focus();
  },
);

// Every done step, wherever it is listed: a parallel branch can finish below the failed one.
function keptText(): string {
  const names = props.steps.filter((step) => step.state === "done").map((step) => step.name);
  if (names.length === 0) return text.value.nothingKept;
  return fmt(text.value.kept, { n: new Intl.ListFormat(props.locale).format(names) });
}

/** Open or close the question and move the focus to `selector` inside the same step ("" is the step itself). */
async function ask(event: Event, id: string | null, selector: string): Promise<void> {
  const item = event.target instanceof Element ? event.target.closest<HTMLElement>(".ui-run-steps__item") : null;
  asking.value = id;
  await nextTick();
  (selector === "" ? item : item?.querySelector<HTMLElement>(selector))?.focus();
}

function confirm(event: Event, id: string): void {
  emit("retry", id);
  void ask(event, null, "");
}
</script>

<template>
  <ol ref="list" class="ui-run-steps" :aria-label="text.region">
    <li
      v-for="(row, index) in rows"
      :key="row.step.id"
      class="ui-run-steps__item"
      :class="`ui-run-steps__item--${row.state}`"
      :aria-current="row.state === 'running' ? 'step' : undefined"
      tabindex="-1"
    >
      <div class="ui-run-steps__head">
        <svg class="ui-run-steps__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICONS[row.state]" /></svg>
        <span class="ui-run-steps__name">{{ row.step.name }}</span>
        <span class="ui-run-steps__state">{{ text[row.state] }}</span>
      </div>
      <dl v-if="row.duration || row.time || row.step.branch || row.facts.length" class="ui-run-steps__facts">
        <div v-if="row.step.branch" class="ui-run-steps__fact">
          <dt>{{ text.branch }}</dt>
          <dd>{{ row.step.branch }}</dd>
        </div>
        <div v-if="row.duration" class="ui-run-steps__fact">
          <dt>{{ text.duration }}</dt>
          <dd>{{ row.duration }}</dd>
        </div>
        <div v-if="row.time" class="ui-run-steps__fact">
          <dt>{{ text.time }}</dt>
          <dd><time :datetime="row.time.iso">{{ row.time.text }}</time></dd>
        </div>
        <div v-for="fact in row.facts" :key="fact.key" class="ui-run-steps__fact" :class="`ui-run-steps__fact--${fact.key}`">
          <dt>{{ fact.label }}</dt>
          <dd>{{ fact.value }}</dd>
        </div>
      </dl>
      <template v-if="row.state === 'failed' && row.step.retry">
        <div v-if="asking === row.step.id" class="ui-run-steps__ask" @keydown.esc.stop.prevent="ask($event, null, '.ui-run-steps__retry')">
          <p :id="`${baseId}-${String(index)}`" class="ui-run-steps__kept">{{ keptText() }}</p>
          <button type="button" class="ui-run-steps__button ui-run-steps__confirm" :aria-describedby="`${baseId}-${String(index)}`" @click="confirm($event, row.step.id)">
            {{ text.confirm }}
          </button>
          <button type="button" class="ui-run-steps__button" @click="ask($event, null, '.ui-run-steps__retry')">{{ text.cancel }}</button>
        </div>
        <button
          v-else
          type="button"
          class="ui-run-steps__button ui-run-steps__retry"
          :aria-label="fmt(text.retryStep, { n: row.step.name })"
          @click="ask($event, row.step.id, '.ui-run-steps__confirm')"
        >
          {{ text.retry }}
        </button>
      </template>
    </li>
  </ol>
</template>
