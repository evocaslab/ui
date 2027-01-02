<script setup lang="ts" generic="T extends QuadrantItem">
import { computed, nextTick, ref, useId, watch } from "vue";

import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import type { Quadrant, QuadrantItem } from "./quadrantBoard";

/**
 * A board of tasks sorted into named quadrants (an Eisenhower matrix). Each quadrant is a labelled group with a count
 * and an "Add task" button. Every item has a done checkbox and "Move to <quadrant>" buttons, so the keyboard path is
 * complete; dragging an item onto another quadrant (HTML5 drag and drop) is only a shortcut on top of it. The board
 * keeps no state: it emits `move` ({id, from, to}), `toggle-done` ({id, done}) and `add` (the quadrant key) and the
 * parent updates `items`. Slots: `item` (scope `{ item }`, replaces the title) and `focus` (scope `{ item }`). With
 * `focus` set, a line "Do this first" shows the first not-done item of the first quadrant. Quadrants stack on a phone
 * and form a 2x2 grid from 40rem.
 * With `add-title` the "Add task" button opens an inline title field in its quadrant instead of emitting `add`: Enter
 * emits `create` ({quadrant, title}, the title trimmed; an empty one is not sent), Escape cancels, and both put focus
 * back on the button. To show the rows of a list engine (so the toolbar's search and filters apply), map them with
 * `useQuadrantItems(list, toItem)`.
 */
const props = defineProps<{ items: T[]; quadrants: Quadrant[]; focus?: boolean; addTitle?: boolean }>();
const emit = defineEmits<{
  move: [payload: { id: T["id"]; from: string; to: string }];
  "toggle-done": [payload: { id: T["id"]; done: boolean }];
  add: [quadrant: string];
  create: [payload: { quadrant: string; title: string }];
}>();
defineSlots<{ item?: (scope: { item: T }) => unknown; focus?: (scope: { item: T }) => unknown }>();

const text = useShellText();
const uid = useId();
const dragging = ref<{ id: T["id"]; from: string } | undefined>();
const over = ref<string | undefined>();

const byQuadrant = computed(() => props.quadrants.map((q) => ({ q, items: props.items.filter((i) => i.quadrant === q.key) })));
const first = computed(() => {
  const key = props.quadrants[0]?.key;
  return props.items.find((i) => i.quadrant === key && i.done !== true);
});

// The inline "new task" field (with `addTitle`): one open at a time, keyed by quadrant.
const root = ref<HTMLElement | null>(null);
const drafting = ref<string | undefined>();
const draft = ref("");
async function startAdd(key: string): Promise<void> {
  if (props.addTitle !== true) {
    emit("add", key);
    return;
  }
  drafting.value = key;
  draft.value = "";
  await nextTick();
  root.value?.querySelector<HTMLInputElement>("[data-quadrant-new]")?.focus();
}
/** Close the field and, when it had focus, put focus back on that quadrant's "Add task" button. */
async function closeDraft(key: string): Promise<void> {
  drafting.value = undefined;
  draft.value = "";
  await nextTick();
  root.value?.querySelector<HTMLButtonElement>(`[data-quadrant-add="${CSS.escape(key)}"]`)?.focus();
}
async function submitDraft(key: string): Promise<void> {
  const title = draft.value.trim();
  if (title === "") return;
  emit("create", { quadrant: key, title });
  await closeDraft(key);
}
/** Leaving an empty field closes it; a typed title stays until Enter or Escape. */
function onDraftBlur(key: string): void {
  if (drafting.value === key && draft.value.trim() === "") {
    drafting.value = undefined;
  }
}

/** The item a move button sent away: its buttons are new ones in the other cell. */
let moved: T["id"] | undefined;
/** The pressed button: a user who has left it since (a slow save) is not pulled back. */
let pressed: Element | null = null;
function move(id: T["id"], from: string, to: string): void {
  moved = id;
  pressed = document.activeElement;
  emit("move", { id, from, to });
}
watch(byQuadrant, async () => {
  const id = moved;
  moved = undefined;
  if (id === undefined || document.activeElement !== pressed || root.value?.contains(pressed) !== true) return;
  await nextTick();
  const item = [...(root.value?.querySelectorAll<HTMLElement>("[data-item]") ?? [])].find((row) => row.dataset["item"] === String(id));
  item?.querySelector<HTMLElement>("button")?.focus();
});
function count(n: number): string {
  return fmt(n === 1 ? text.quadrantCountOne : text.quadrantCount, { n });
}
function dragStart(event: DragEvent, item: T): void {
  dragging.value = { id: item.id, from: item.quadrant };
  event.dataTransfer?.setData("text/plain", String(item.id));
}
function dragEnd(): void {
  dragging.value = undefined;
  over.value = undefined;
}
function drop(key: string): void {
  const d = dragging.value;
  dragEnd();
  if (d !== undefined && d.from !== key) emit("move", { id: d.id, from: d.from, to: key });
}
</script>

<template>
  <div ref="root" class="ui-quad">
    <p v-if="focus === true && first" class="ui-quad__focus" data-testid="quadrant-focus">
      <strong>{{ text.quadrantFocus }}:</strong>{{ " " }}
      <slot name="focus" :item="first">{{ first.title }}</slot>
    </p>
    <div class="ui-quad__grid">
      <div
        v-for="{ q, items: list } in byQuadrant"
        :key="q.key"
        class="ui-quad__cell"
        :class="{ 'ui-quad__cell--over': over === q.key }"
        role="group"
        :aria-labelledby="`${uid}-${q.key}`"
        :data-quadrant="q.key"
        @dragover.prevent="over = q.key"
        @dragleave="over = undefined"
        @drop.prevent="drop(q.key)"
      >
        <div class="ui-quad__head">
          <h3 :id="`${uid}-${q.key}`" class="ui-quad__title">{{ q.title }}</h3>
          <span class="ui-quad__count">{{ count(list.length) }}</span>
        </div>
        <p v-if="q.hint" class="ui-quad__hint">{{ q.hint }}</p>
        <ul v-if="list.length > 0" class="ui-quad__list">
          <li v-for="item in list" :key="item.id" :data-item="item.id" class="ui-quad__item" :class="{ 'ui-quad__item--done': item.done === true }" draggable="true" @dragstart="dragStart($event, item)" @dragend="dragEnd">
            <label class="ui-quad__check">
              <input type="checkbox" :checked="item.done === true" :aria-label="fmt(text.quadrantDone, { n: item.title })" @change="emit('toggle-done', { id: item.id, done: ($event.target as HTMLInputElement).checked })" />
            </label>
            <span class="ui-quad__text"><slot name="item" :item="item">{{ item.title }}</slot></span>
            <span class="ui-quad__moves" role="group" :aria-label="fmt(text.quadrantMoves, { n: item.title })">
              <template v-for="target in quadrants" :key="target.key">
                <button v-if="target.key !== q.key" type="button" class="ui-quad__move" :aria-label="`${fmt(text.quadrantMoveTo, { n: target.title })}: ${item.title}`" @click="move(item.id, q.key, target.key)">
                  {{ fmt(text.quadrantMoveTo, { n: target.title }) }}
                </button>
              </template>
            </span>
          </li>
        </ul>
        <p v-else class="ui-quad__empty">{{ text.quadrantEmpty }}</p>
        <input
          v-if="drafting === q.key"
          v-model="draft"
          type="text"
          class="ui-quad__new"
          data-quadrant-new
          :aria-label="fmt(text.quadrantNewTitle, { n: q.title })"
          :placeholder="fmt(text.quadrantNewTitle, { n: q.title })"
          @keydown.enter.prevent="submitDraft(q.key)"
          @keydown.esc.prevent="closeDraft(q.key)"
          @blur="onDraftBlur(q.key)"
        />
        <button v-else type="button" class="ui-quad__add" :data-quadrant-add="q.key" @click="startAdd(q.key)">{{ text.quadrantAdd }}</button>
      </div>
    </div>
  </div>
</template>
