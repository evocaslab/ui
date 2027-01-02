<script setup lang="ts" generic="R">
import "./lists/lists.css";
import { nextTick, ref, useTemplateRef } from "vue";

import { describeDateRange, fmt, useListText } from "./lists/listText";
import type { SavedView, ViewShareTarget } from "./lists/savedViews";
import type { List } from "./lists/useList";
import type { Pins } from "./shell/pins";
import { useToasts } from "./shell/toasts";
import { viewPinLocation } from "./shell/viewPins";
import { ICON_FILTER_OUTLINE } from "./theme/icons";
import UiManageViewsDialog from "./UiManageViewsDialog.vue";
import UiPinToggle from "./UiPinToggle.vue";

/**
 * The saved views of a list in one disclosure: apply one, save the current search, sort and filters under a name
 * ("Save current view") or only the search and filters as a saved filter ("Save current filters"; applying it keeps
 * the sort and layout), remove one after a confirmation. A saved filter shows a filter icon in its own tone
 * (`--ui-list-saved-filter-tone`) and is named "Saved filter: <name>". Arrow keys move between the entries, Enter
 * applies, Delete asks to remove. With `pins` (from `usePins`), each view gets a pin button and the form a "Save view
 * and pin" button: the pin is `view:<list id>/<name>`, so it keeps the view's name, never its filters.
 * "Manage views" opens `UiManageViewsDialog` (rename, reorder, duplicate, share with `shareTargets`, remove with Undo).
 * Another user's view (`SavedView.owner`) says who shared it and cannot be removed or saved over.
 * `UiListToolbar` includes it; it also stands alone for a custom toolbar.
 */
const props = defineProps<{ list: List<R>; pins?: Pins | undefined; shareTargets?: readonly ViewShareTarget[] | undefined }>();
const text = useListText();
const name = ref("");
const pending = ref<string | null>(null);
const saveError = ref("");
const listEl = useTemplateRef<HTMLUListElement>("listEl");
const managing = ref(false);
// The dialog is mounted on first use and stays, so it can close with its own transition and return focus.
const managed = ref(false);

function manage(): void {
  managed.value = true;
  managing.value = true;
}

/** What the dialog or the list says about another user's view. */
const sharedBy = (view: SavedView): string => (props.list.views.readOnly(view.name) ? fmt(text.viewSharedBy, { owner: view.owner ?? "" }) : "");

const isFilter = (view: SavedView): boolean => view.kind === "filters";
const pinOf = (viewName: string): string => viewPinLocation(props.list.definition.id, viewName);
// Empty without a limit: the pin button's tooltip then shows its label.
const fullText = (): string => (props.pins?.max === undefined ? "" : fmt(text.pinsFull, { n: props.pins.max }));

function save(kind: "filters" | "view" | "pin" = "view"): void {
  try {
    const saved = name.value.trim();
    const other = props.list.views.views.value.find((view) => view.name === saved && props.list.views.readOnly(view.name));
    if (other !== undefined) {
      saveError.value = fmt(text.viewReadOnly, { n: saved, owner: other.owner ?? "" });
      return;
    }
    if (kind === "filters") props.list.views.saveFilters(name.value, props.list.query);
    else props.list.views.save(name.value, props.list.query);
    if (kind === "pin" && props.pins?.isPinned(pinOf(saved)) === false) props.pins.toggle(pinOf(saved));
    name.value = "";
    saveError.value = "";
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : String(error);
  }
}

/** The date tokens a view holds, in words ("Created: Last 7 days"). */
function tokensOf(view: SavedView): string {
  const parts: string[] = [];
  for (const filter of props.list.definition.filters ?? []) {
    const values = filter.kind === "date-range" ? view.query.filters[filter.key] : undefined;
    if (values !== undefined && values.length > 0) parts.push(`${filter.label}: ${values.map((token) => describeDateRange(token, text)).join(", ")}`);
  }
  return parts.join("; ");
}

function applyButtons(): HTMLButtonElement[] {
  return [...(listEl.value?.querySelectorAll<HTMLButtonElement>("[data-view-apply]") ?? [])];
}

function onKey(event: KeyboardEvent, viewName: string): void {
  const buttons = applyButtons();
  const at = buttons.indexOf(event.currentTarget as HTMLButtonElement); // reason: the handler is bound to these buttons
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const next = buttons[(at + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length];
    next?.focus();
  } else if (event.key === "Delete" && !props.list.views.readOnly(viewName)) {
    event.preventDefault();
    pending.value = viewName;
    void nextTick(() => listEl.value?.querySelector<HTMLButtonElement>("[data-confirm-remove]")?.focus());
  }
}

function confirmRemove(viewName: string): void {
  // The user confirmed removing the view, so its pin goes with it.
  if (props.list.views.remove(viewName) !== null) props.pins?.remove(pinOf(viewName));
  pending.value = null;
  const change = props.list.views.defaultChange.value;
  if (change !== null) {
    useToasts().push({ kind: "info", message: fmt(text.defaultMoved, { from: change.from, to: change.to }) });
    props.list.views.dismissDefaultChange();
  }
}
</script>

<template>
  <details class="ui-list__pop ui-views">
    <summary class="ui-list__btn">{{ text.views }}</summary>
    <div>
      <ul v-if="list.views.views.value.length > 0" ref="listEl" class="ui-views__list" :aria-label="text.savedViews">
        <li v-for="view in list.views.views.value" :key="view.name">
          <template v-if="pending === view.name">
            <span role="alert">{{ fmt(text.confirmRemoveView, { n: view.name }) }}</span>
            <button type="button" class="ui-list__btn ui-list__btn--danger" data-confirm-remove @click="confirmRemove(view.name)">
              {{ text.confirmRemove }}
            </button>
            <button type="button" class="ui-list__btn" @click="pending = null">{{ text.cancel }}</button>
          </template>
          <template v-else>
            <button
              v-if="isFilter(view)"
              type="button"
              class="ui-list__btn ui-views__filter"
              data-view-apply
              data-saved-filter
              :aria-label="fmt(text.savedFilter, { n: view.name })"
              @click="list.applyView(view.name)"
              @keydown="onKey($event, view.name)"
            >
              <svg class="ui-views__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_FILTER_OUTLINE" /></svg>
              {{ view.name }}
            </button>
            <button v-else type="button" class="ui-list__btn" data-view-apply @click="list.applyView(view.name)" @keydown="onKey($event, view.name)">
              {{ view.name }}
            </button>
            <small v-if="tokensOf(view) !== ''" class="ui-views__tokens" data-view-tokens>{{ tokensOf(view) }}</small>
            <small v-if="sharedBy(view) !== ''" data-view-owner>{{ sharedBy(view) }}</small>
            <button
              v-if="!isFilter(view)"
              type="button"
              class="ui-list__btn"
              data-view-default
              :aria-pressed="list.views.defaultName.value === view.name"
              :aria-label="list.views.defaultName.value === view.name ? text.defaultView : fmt(text.setDefaultView, { n: view.name })"
              :disabled="list.views.defaultName.value === view.name"
              :title="text.defaultView"
              @click="list.views.setDefault(view.name)"
            >
              {{ list.views.defaultName.value === view.name ? "★" : "☆" }}
            </button>
            <UiPinToggle
              v-if="pins && !isFilter(view)"
              data-view-pin
              :label="fmt(pins.isPinned(pinOf(view.name)) ? text.unpinView : text.pinView, { n: view.name })"
              :pinned="pins.isPinned(pinOf(view.name))"
              :full="!pins.canPinMore.value"
              :full-text="fullText()"
              :busy="pins.busy.value"
              @toggle="pins.toggle(pinOf(view.name))"
            />
            <button
              v-if="!list.views.readOnly(view.name)"
              type="button"
              class="ui-list__btn ui-list__btn--danger"
              :aria-label="fmt(text.removeView, { n: view.name })"
              :title="fmt(text.removeView, { n: view.name })"
              @click="pending = view.name"
            >
              ✕
            </button>
          </template>
        </li>
      </ul>
      <p v-else>{{ text.noSavedViews }}</p>
      <form @submit.prevent="save('view')">
        <input v-model="name" type="text" :aria-label="text.viewName" :placeholder="text.viewName" />
        <button type="submit" class="ui-list__btn" :disabled="name.trim() === ''">{{ text.saveView }}</button>
        <button type="button" class="ui-list__btn" data-save-filter :disabled="name.trim() === ''" @click="save('filters')">{{ text.saveFilter }}</button>
        <button
          v-if="pins"
          type="button"
          class="ui-list__btn"
          data-save-pin
          :disabled="name.trim() === '' || !pins.canPinMore.value"
          @click="save('pin')"
        >
          {{ text.saveViewAndPin }}
        </button>
      </form>
      <p v-if="saveError !== ''" role="alert">{{ saveError }}</p>
      <button v-if="list.views.views.value.length > 0" type="button" class="ui-list__btn" data-manage-views aria-haspopup="dialog" @click="manage">
        {{ text.manageViews }}
      </button>
      <UiManageViewsDialog v-if="managed" v-model="managing" :list="list" :pins="pins" :share-targets="shareTargets" />
    </div>
  </details>
</template>
