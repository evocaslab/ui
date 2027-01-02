<script setup lang="ts" generic="R">
import "./lists/lists.css";
import { computed, nextTick, ref, useId, useTemplateRef } from "vue";

import { describeDateRange, fmt, useListText } from "./lists/listText";
import { usePanelAlign } from "./lists/panelAlign";
import type { SavedView, ViewShareTarget } from "./lists/savedViews";
import type { List } from "./lists/useList";
import type { Pins } from "./shell/pins";
import { useToasts } from "./shell/toasts";
import { viewPinLocation } from "./shell/viewPins";
import { ICON_FILTER_OUTLINE } from "./theme/icons";
import UiManageViewsDialog from "./UiManageViewsDialog.vue";
import UiPinToggle from "./UiPinToggle.vue";

/**
 * The saved views of a list in one menu: one plain row per view, its name applies it, a check marks the current one
 * (`aria-current`), and the star (default view), pin and remove buttons end the row; they show on hover and focus, and
 * always on a touch screen. Views other people share stand under "Shared by <owner>" and cannot be removed or saved
 * over. "Save current view" opens the name field; its choices save only the search and filters as a saved filter
 * (applying it keeps the sort and layout) or, with `pins` (from `usePins`), pin the new view too: the pin is
 * `view:<list id>/<name>`, so it keeps the view's name, never its filters. A saved filter shows a filter icon in its
 * own tone (`--ui-list-saved-filter-tone`) and is named "Saved filter: <name>". Arrow keys move between the entries,
 * Enter applies, Delete asks to remove, Escape closes the name field first, then the menu.
 * "Manage views" opens `UiManageViewsDialog` (rename, reorder, duplicate, share with `shareTargets`, remove with Undo).
 * `UiListToolbar` includes it; it also stands alone for a custom toolbar, where it is as tall as the fields beside it
 * (`--ui-list-control-h`).
 */
const props = defineProps<{ list: List<R>; pins?: Pins | undefined; shareTargets?: readonly ViewShareTarget[] | undefined }>();
const text = useListText();
const uid = useId();
const name = ref("");
const pending = ref<string | null>(null);
const saveError = ref("");
const root = useTemplateRef<HTMLDetailsElement>("root");
const { alignEnd, onToggle } = usePanelAlign(root);
// The save form: closed until asked for, so the menu opens as a list of views and not as a form.
const saving = ref(false);
const filtersOnly = ref(false);
const pinIt = ref(false);
const managing = ref(false);
// The dialog is mounted on first use and stays, so it can close with its own transition and return focus.
const managed = ref(false);

const STAR = "M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 17l-5.4 3 1.2-6-4.5-4.2 6.1-.7z";

function manage(): void {
  managed.value = true;
  managing.value = true;
}

const isFilter = (view: SavedView): boolean => view.kind === "filters";
const isCurrent = (view: SavedView): boolean => !isFilter(view) && props.list.activeView.value === view.name;
const isDefault = (view: SavedView): boolean => props.list.views.defaultName.value === view.name;
const pinOf = (viewName: string): string => viewPinLocation(props.list.definition.id, viewName);
// Empty without a limit: the pin button's tooltip then shows its label.
const fullText = (): string => (props.pins?.max === undefined ? "" : fmt(text.pinsFull, { n: props.pins.max }));

/** The user's own views first, then one group per person who shares some; each keeps the order of "Manage views". */
const groups = computed<{ owner: string | undefined; views: SavedView[] }[]>(() => {
  const own: SavedView[] = [];
  const shared = new Map<string, SavedView[]>();
  for (const view of props.list.views.views.value) {
    if (!props.list.views.readOnly(view.name)) own.push(view);
    else shared.set(view.owner ?? "", [...(shared.get(view.owner ?? "") ?? []), view]);
  }
  const others = [...shared].map(([owner, views]) => ({ owner, views }));
  return own.length > 0 ? [{ owner: undefined, views: own }, ...others] : others;
});

/** Focus the first match inside the menu once it is drawn. */
function focusOn(...selectors: string[]): void {
  void nextTick(() => {
    for (const selector of selectors) {
      const found = root.value?.querySelector<HTMLElement>(selector);
      if (found) {
        found.focus();
        return;
      }
    }
  });
}

function openForm(): void {
  saving.value = true;
  focusOn("[data-view-name]");
}
function closeForm(): void {
  saving.value = false;
  name.value = "";
  saveError.value = "";
  filtersOnly.value = false;
  pinIt.value = false;
  focusOn("[data-save-open]");
}

const canPin = computed(() => !filtersOnly.value && props.pins?.canPinMore.value === true);
const pinsNew = computed(() => pinIt.value && canPin.value);
/** The one main button says what it will do. */
const saveLabel = computed(() => (filtersOnly.value ? text.saveFilter : pinsNew.value ? text.saveViewAndPin : text.saveView));

function save(): void {
  const saved = name.value.trim();
  if (saved === "") return;
  try {
    const other = props.list.views.views.value.find((view) => view.name === saved && props.list.views.readOnly(view.name));
    if (other !== undefined) {
      saveError.value = fmt(text.viewReadOnly, { n: saved, owner: other.owner ?? "" });
      return;
    }
    if (filtersOnly.value) props.list.views.saveFilters(name.value, props.list.query);
    else props.list.views.save(name.value, props.list.query);
    if (pinsNew.value && props.pins?.isPinned(pinOf(saved)) === false) props.pins.toggle(pinOf(saved));
    closeForm();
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
  return [...(root.value?.querySelectorAll<HTMLButtonElement>("[data-view-apply]") ?? [])];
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
    askRemove(viewName);
  }
}

/** Escape in layers: the question or the name field first, then the menu; a dialog keeps its own. */
function onEscape(event: KeyboardEvent): void {
  if (event.defaultPrevented || root.value?.open !== true) return;
  if (event.target instanceof Element && event.target.closest("dialog, [role=dialog]") !== null) return;
  event.preventDefault();
  event.stopPropagation();
  if (pending.value !== null) keep(pending.value);
  else if (saving.value) closeForm();
  else {
    root.value.open = false;
    root.value.querySelector("summary")?.focus();
  }
}

function askRemove(viewName: string): void {
  pending.value = viewName;
  focusOn("[data-confirm-remove]");
}
function keep(viewName: string): void {
  pending.value = null;
  focusOn(`[data-view-entry="${CSS.escape(viewName)}"] [data-view-apply]`);
}

function confirmRemove(viewName: string): void {
  // The user confirmed removing the view, so its pin goes with it.
  if (props.list.views.remove(viewName) !== null) props.pins?.remove(pinOf(viewName));
  pending.value = null;
  focusOn("[data-view-apply]", "[data-save-open]");
  const change = props.list.views.defaultChange.value;
  if (change !== null) {
    useToasts().push({ kind: "info", message: fmt(text.defaultMoved, { from: change.from, to: change.to }) });
    props.list.views.dismissDefaultChange();
  }
}
</script>

<template>
  <details ref="root" class="ui-list__pop ui-views" :data-align="alignEnd ? 'end' : undefined" @toggle="onToggle" @keydown.esc="onEscape">
    <summary class="ui-list__btn">{{ text.views }}</summary>
    <div>
      <template v-for="(group, at) in groups" :key="group.owner ?? ''">
        <p v-if="group.owner !== undefined" :id="`${uid}-${at}`" class="ui-views__owner" data-view-owner>{{ fmt(text.viewSharedBy, { owner: group.owner }) }}</p>
        <ul
          class="ui-views__list"
          :aria-label="group.owner === undefined ? text.savedViews : undefined"
          :aria-labelledby="group.owner === undefined ? undefined : `${uid}-${at}`"
        >
          <li v-for="view in group.views" :key="view.name" class="ui-views__row" :data-view-entry="view.name">
            <div v-if="pending === view.name" class="ui-views__ask">
              <span role="alert">{{ fmt(text.confirmRemoveView, { n: view.name }) }}</span>
              <button type="button" class="ui-list__btn ui-list__btn--danger" data-confirm-remove @click="confirmRemove(view.name)">
                {{ text.confirmRemove }}
              </button>
              <button type="button" class="ui-list__btn" @click="keep(view.name)">{{ text.cancel }}</button>
            </div>
            <template v-else>
              <button
                type="button"
                class="ui-list__btn ui-views__item"
                :class="{ 'ui-views__filter': isFilter(view) }"
                data-view-apply
                :data-saved-filter="isFilter(view) ? '' : undefined"
                :aria-label="isFilter(view) ? fmt(text.savedFilter, { n: view.name }) : undefined"
                :aria-current="isCurrent(view) ? 'true' : undefined"
                @click="list.applyView(view.name)"
                @keydown="onKey($event, view.name)"
              >
                <svg v-if="isFilter(view)" class="ui-views__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_FILTER_OUTLINE" /></svg>
                {{ view.name }}
              </button>
              <span class="ui-views__actions" :data-pins="pins ? '' : undefined">
                <button
                  v-if="!isFilter(view)"
                  type="button"
                  class="ui-list__btn ui-views__action"
                  data-view-default
                  :aria-pressed="isDefault(view)"
                  :aria-label="isDefault(view) ? text.defaultView : fmt(text.setDefaultView, { n: view.name })"
                  :disabled="isDefault(view)"
                  :title="isDefault(view) ? text.defaultView : fmt(text.setDefaultView, { n: view.name })"
                  @click="list.views.setDefault(view.name)"
                >
                  <svg class="ui-views__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="STAR" :fill="isDefault(view) ? 'currentColor' : 'none'" /></svg>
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
                  v-if="group.owner === undefined"
                  type="button"
                  class="ui-list__btn ui-views__action ui-views__remove"
                  :aria-label="fmt(text.removeView, { n: view.name })"
                  :title="fmt(text.removeView, { n: view.name })"
                  @click="askRemove(view.name)"
                >
                  <svg class="ui-views__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </span>
              <small v-if="tokensOf(view) !== ''" class="ui-views__tokens" data-view-tokens>{{ tokensOf(view) }}</small>
            </template>
          </li>
        </ul>
      </template>
      <p v-if="groups.length === 0" class="ui-views__none">{{ text.noSavedViews }}</p>
      <div class="ui-views__foot">
        <form v-if="saving" @submit.prevent="save">
          <input v-model="name" type="text" data-view-name :aria-label="text.viewName" :placeholder="text.viewName" />
          <label><input v-model="filtersOnly" type="checkbox" data-save-filter />{{ text.saveFiltersOnly }}</label>
          <label v-if="pins"><input v-model="pinIt" type="checkbox" data-save-pin :disabled="!canPin" />{{ text.savePinned }}</label>
          <p v-if="saveError !== ''" role="alert">{{ saveError }}</p>
          <button type="submit" class="ui-list__btn ui-list__btn--primary" :disabled="name.trim() === ''">{{ saveLabel }}</button>
          <button type="button" class="ui-list__btn" data-save-cancel @click="closeForm">{{ text.cancel }}</button>
        </form>
        <button v-else type="button" class="ui-list__btn ui-views__item" data-save-open @click="openForm">
          <svg class="ui-views__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" /></svg>
          {{ text.saveView }}
        </button>
        <button v-if="groups.length > 0" type="button" class="ui-list__btn ui-views__item" data-manage-views aria-haspopup="dialog" @click="manage">
          {{ text.manageViews }}
        </button>
      </div>
      <UiManageViewsDialog v-if="managed" v-model="managing" :list="list" :pins="pins" :share-targets="shareTargets" />
    </div>
  </details>
</template>
