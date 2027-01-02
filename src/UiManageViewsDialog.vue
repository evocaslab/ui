<script setup lang="ts" generic="R">
import "./dialogActions.css";
import "./lists/lists.css";
import { nextTick, ref, watch } from "vue";

import { useDialogConfig } from "./dialogs/dialogText";
import DialogTitle from "./DialogTitle.vue";
import { fmt, useListText } from "./lists/listText";
import type { RestoreView, SavedView, ViewShareTarget } from "./lists/savedViews";
import type { List } from "./lists/useList";
import MovableDialog from "./MovableDialog.vue";
import type { Pins } from "./shell/pins";
import { useToasts } from "./shell/toasts";
import { viewPinLocation } from "./shell/viewPins";

/**
 * "Manage views": the list's saved views and filters in their order, each with move up/down, rename in place, duplicate,
 * set default, remove with Undo and, when the app passes `shareTargets`, who can see it (only you, or one target, which
 * sees it read-only). Another user's view (`SavedView.owner`) can only be moved, copied or made the default. Every
 * change is saved at once, so the dialog has no Save button; a removal not undone here is offered again as a toast when
 * the dialog closes. With `pins`, a renamed view keeps its pin. `UiSavedViewsMenu` opens it; `v-model` is open.
 */
const props = defineProps<{ list: List<R>; pins?: Pins | undefined; shareTargets?: readonly ViewShareTarget[] | undefined }>();
const open = defineModel<boolean>({ required: true });
const text = useListText();
const { icons } = useDialogConfig();

interface Removal {
  id: number;
  name: string;
  message: string;
  restore: RestoreView;
}

const renaming = ref<string | null>(null);
const newName = ref("");
const renameError = ref("");
const removals = ref<Removal[]>([]);
const announcement = ref("");
let removalCount = 0;

const views = (): SavedView[] => props.list.views.views.value;
const isFilter = (view: SavedView): boolean => view.kind === "filters";
const isDefault = (view: SavedView): boolean => props.list.views.defaultName.value === view.name;
const readOnly = (view: SavedView): boolean => props.list.views.readOnly(view.name);

/** The targets to choose from, with the view's own one when the app no longer offers it. */
function targetsFor(view: SavedView): readonly ViewShareTarget[] {
  const targets = props.shareTargets ?? [];
  const current = view.sharedWith;
  return current === undefined || targets.some((target) => target.value === current) ? targets : [...targets, { value: current, label: current }];
}

const body = ref<HTMLElement | null>(null);

/** After the next render, focus the first of `selectors` that exists in the view's row. */
function focusRow(name: string, ...selectors: string[]): void {
  void nextTick(() => {
    const row = body.value?.querySelector(`[data-view-row="${CSS.escape(name)}"]`);
    for (const selector of selectors) {
      const element = row?.querySelector<HTMLElement>(selector);
      if (element) return element.focus();
    }
  });
}

function move(name: string, direction: "up" | "down"): void {
  props.list.views.move(name, direction);
  announcement.value = fmt(text.viewMoved, { n: name, i: views().findIndex((view) => view.name === name) + 1, total: views().length });
  focusRow(name, `[data-move=${direction}]`, "[data-move]");
}

function startRename(name: string): void {
  renaming.value = name;
  newName.value = name;
  renameError.value = "";
  void nextTick(() => body.value?.querySelector<HTMLInputElement>("[data-rename-form] input")?.select());
  void nextTick(() => body.value?.querySelector<HTMLInputElement>("[data-rename-form] input")?.focus());
}

function endRename(name: string): void {
  renaming.value = null;
  focusRow(name, "[data-rename]");
}

function submitRename(name: string): void {
  const next = newName.value.trim();
  if (next === "") return;
  if (!props.list.views.rename(name, next)) {
    renameError.value = fmt(text.viewNameTaken, { n: next });
    return;
  }
  props.pins?.relocate(viewPinLocation(props.list.definition.id, name), viewPinLocation(props.list.definition.id, next));
  if (next !== name) announcement.value = fmt(text.viewRenamed, { n: next });
  endRename(next);
}

function duplicate(name: string): void {
  const copy = props.list.views.duplicate(name, fmt(text.copyName, { n: name }));
  if (copy === null) return;
  announcement.value = fmt(text.viewDuplicated, { n: copy });
  focusRow(copy, "[data-rename]");
}

/** Pin again with the user's own label, then step it back to the place it had (`toggle` adds at the end). */
function restorePin(pin: string, label: string | undefined, at: number): void {
  const pins = props.pins;
  if (pins === undefined || pins.isPinned(pin) || !pins.toggle(pin, label)) return;
  for (let place = pins.pins.value.length - 1; place > at; place -= 1) pins.move(pin, "earlier");
}

function remove(name: string): void {
  const restoreView = props.list.views.remove(name);
  if (restoreView === null) return;
  // The view's pin goes with it and comes back with Undo.
  const pin = viewPinLocation(props.list.definition.id, name);
  const at = props.pins?.pins.value.findIndex((other) => other.location === pin) ?? -1;
  const label = props.pins?.pins.value[at]?.label;
  props.pins?.remove(pin);
  const restore = (): boolean => {
    const restored = restoreView();
    if (restored && at >= 0) restorePin(pin, label, at);
    return restored;
  };
  const parts = [fmt(text.viewRemoved, { n: name })];
  const change = props.list.views.defaultChange.value;
  if (change !== null) {
    parts.push(fmt(text.defaultMoved, { from: change.from, to: change.to }));
    props.list.views.dismissDefaultChange();
  }
  removalCount += 1;
  const id = removalCount;
  removals.value.push({ id, name, message: parts.join(". "), restore });
  announcement.value = parts.join(". ");
  void nextTick(() => body.value?.querySelector<HTMLButtonElement>(`[data-removal="${String(id)}"] [data-undo]`)?.focus());
}

function undo(removal: Removal): void {
  removals.value = removals.value.filter((other) => other.id !== removal.id);
  if (!removal.restore()) {
    announcement.value = fmt(text.viewNameTaken, { n: removal.name });
    return;
  }
  announcement.value = "";
  focusRow(removal.name, "[data-rename]", "[data-duplicate]");
}

// A toast cannot be reached behind a modal dialog, so the undo lives inside it until it closes.
watch(open, (isOpen) => {
  if (isOpen) return;
  for (const removal of removals.value) useToasts().pushUndo(removal.message, () => void removal.restore(), { label: text.undo });
  removals.value = [];
  renaming.value = null;
  announcement.value = "";
});
</script>

<template>
  <MovableDialog v-model="open" name="manage-views" :expandable="false" max-width="640">
    <v-card>
      <DialogTitle :icon="icons.bookmarks" :on-close="() => (open = false)">{{ text.manageViews }}</DialogTitle>
      <v-card-text>
        <div ref="body" class="ui-manage-views">
          <ul v-if="list.views.views.value.length > 0" class="ui-manage-views__list" :aria-label="text.savedViews">
            <li v-for="(view, index) in list.views.views.value" :key="view.name" class="ui-manage-views__row" :data-view-row="view.name">
              <form v-if="renaming === view.name" class="ui-manage-views__rename" data-rename-form @submit.prevent="submitRename(view.name)">
                <input
                  v-model="newName"
                  type="text"
                  :aria-label="fmt(text.newViewName, { n: view.name })"
                  :aria-invalid="renameError !== ''"
                  :aria-describedby="renameError === '' ? undefined : 'ui-manage-views-error'"
                  @input="renameError = ''"
                  @keydown.esc.stop.prevent="endRename(view.name)"
                />
                <button type="submit" class="ui-list__btn" :disabled="newName.trim() === ''">{{ text.save }}</button>
                <button type="button" class="ui-list__btn" @click="endRename(view.name)">{{ text.cancel }}</button>
                <p v-if="renameError !== ''" id="ui-manage-views-error" role="alert" data-rename-error>{{ renameError }}</p>
              </form>
              <template v-else>
                <span class="ui-manage-views__name">
                  <span>{{ isFilter(view) ? fmt(text.savedFilter, { n: view.name }) : view.name }}</span>
                  <small v-if="readOnly(view)">{{ fmt(text.viewSharedBy, { owner: view.owner ?? "" }) }}</small>
                  <small v-if="isDefault(view)">{{ text.defaultView }}</small>
                </span>
                <span class="ui-manage-views__actions">
                  <button
                    v-if="index > 0"
                    type="button"
                    class="ui-list__btn"
                    data-move="up"
                    :aria-label="fmt(text.columnMoveUp, { n: view.name })"
                    :title="fmt(text.columnMoveUp, { n: view.name })"
                    @click="move(view.name, 'up')"
                  >
                    <span aria-hidden="true">↑</span>
                  </button>
                  <button
                    v-if="index < list.views.views.value.length - 1"
                    type="button"
                    class="ui-list__btn"
                    data-move="down"
                    :aria-label="fmt(text.columnMoveDown, { n: view.name })"
                    :title="fmt(text.columnMoveDown, { n: view.name })"
                    @click="move(view.name, 'down')"
                  >
                    <span aria-hidden="true">↓</span>
                  </button>
                  <button
                    v-if="!isFilter(view)"
                    type="button"
                    class="ui-list__btn"
                    data-view-default
                    :aria-pressed="isDefault(view)"
                    :aria-label="isDefault(view) ? text.defaultView : fmt(text.setDefaultView, { n: view.name })"
                    :title="text.defaultView"
                    @click="list.views.setDefault(view.name)"
                  >
                    <span aria-hidden="true">{{ isDefault(view) ? "★" : "☆" }}</span>
                  </button>
                  <button v-if="!readOnly(view)" type="button" class="ui-list__btn" data-rename :aria-label="fmt(text.renameView, { n: view.name })" @click="startRename(view.name)">
                    {{ text.rename }}
                  </button>
                  <button type="button" class="ui-list__btn" data-duplicate :aria-label="fmt(text.duplicateView, { n: view.name })" @click="duplicate(view.name)">
                    {{ text.duplicate }}
                  </button>
                  <select
                    v-if="!readOnly(view) && targetsFor(view).length > 0"
                    class="ui-manage-views__scope"
                    data-scope
                    :aria-label="fmt(text.viewScope, { n: view.name })"
                    :value="view.sharedWith ?? ''"
                    @change="list.views.setScope(view.name, ($event.target as HTMLSelectElement).value || null)"
                  >
                    <option value="">{{ text.scopePrivate }}</option>
                    <option v-for="target in targetsFor(view)" :key="target.value" :value="target.value">{{ fmt(text.scopeShared, { target: target.label }) }}</option>
                  </select>
                  <button v-if="!readOnly(view)" type="button" class="ui-list__btn ui-list__btn--danger" data-remove :aria-label="fmt(text.removeView, { n: view.name })" @click="remove(view.name)">
                    {{ text.confirmRemove }}
                  </button>
                </span>
              </template>
            </li>
          </ul>
          <p v-else>{{ text.noSavedViews }}</p>
          <p v-for="removal in removals" :key="removal.id" class="ui-manage-views__removed" :data-removal="removal.id">
            <span>{{ removal.message }}</span>
            <button type="button" class="ui-list__btn" data-undo @click="undo(removal)">{{ text.undo }}</button>
          </p>
          <p class="ui-list__sr" role="status" data-announce>{{ announcement }}</p>
        </div>
      </v-card-text>
      <v-card-actions class="ui-dialog-actions">
        <button type="button" class="ui-list__btn" data-close @click="open = false">{{ text.close }}</button>
      </v-card-actions>
    </v-card>
  </MovableDialog>
</template>
