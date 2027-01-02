<script setup lang="ts" generic="R">
import { computed, inject, ref } from "vue";

import { uiDashboardTargetKey, type ViewTileShow } from "./dashboard/viewTiles";
import { describeDateRange, fmt, useListText } from "./lists/listText";
import SavedEntriesMenu from "./lists/SavedEntriesMenu.vue";
import type { MenuEntry, MenuText } from "./lists/savedEntriesMenu";
import type { SavedView, ViewShareTarget } from "./lists/savedViews";
import type { List } from "./lists/useList";
import { logTechnical } from "./lists/userError";
import type { Pins } from "./shell/pins";
import { useShellText } from "./shell/shellText";
import { useToasts } from "./shell/toasts";
import { viewPinLocation } from "./shell/viewPins";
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
 * (`--ui-list-control-h`). In an app that provides `uiDashboardTargetKey` (`dashboardTarget`) for this list, the
 * applied view can be added to the dashboard: as its total, or with its top rows.
 */
const props = defineProps<{ list: List<R>; pins?: Pins | undefined; shareTargets?: readonly ViewShareTarget[] | undefined }>();
const text = useListText();
const filtersOnly = ref(false);
const pinIt = ref(false);
const managing = ref(false);
// The dialog is mounted on first use and stays, so it can close with its own transition and return focus.
const managed = ref(false);

function manage(): void {
  managed.value = true;
  managing.value = true;
}

const dashboardTiles = inject(uiDashboardTargetKey, null);
const shellText = useShellText();
const tileName = computed(() => (dashboardTiles?.listIds.includes(props.list.definition.id) === true ? props.list.activeView.value : null));

async function addTile(name: string, show: ViewTileShow): Promise<void> {
  try {
    await dashboardTiles?.add(props.list.definition.id, name, { show, newName: shellText.dashboardMine });
    useToasts().push({ kind: "success", message: fmt(text.viewAdded, { n: name }) });
  } catch (error) {
    logTechnical(error, "view could not be added to the dashboard");
    useToasts().push({ kind: "error", message: fmt(text.viewNotAdded, { n: name }) });
  }
}

const pinOf = (viewName: string): string => viewPinLocation(props.list.definition.id, viewName);
// Empty without a limit: the pin button's tooltip then shows its label.
const fullText = (): string => (props.pins?.max === undefined ? "" : fmt(text.pinsFull, { n: props.pins.max }));

function entryOf(view: SavedView): MenuEntry {
  const filter = view.kind === "filters";
  return {
    name: view.name,
    owner: props.list.views.readOnly(view.name) ? (view.owner ?? "") : undefined,
    current: !filter && props.list.activeView.value === view.name,
    isDefault: filter ? undefined : props.list.views.defaultName.value === view.name,
    filterLabel: filter ? fmt(text.savedFilter, { n: view.name }) : undefined,
    note: tokensOf(view),
  };
}
const entries = computed(() => props.list.views.views.value.map(entryOf));

const canPin = computed(() => !filtersOnly.value && props.pins?.canPinMore.value === true);
const pinsNew = computed(() => pinIt.value && canPin.value);
/** The one main button says what it will do. */
const saveLabel = computed(() => (filtersOnly.value ? text.saveFilter : pinsNew.value ? text.saveViewAndPin : text.saveView));

const menuText = computed<MenuText>(() => ({
  button: text.views,
  list: text.savedViews,
  sharedBy: text.viewSharedBy,
  confirmRemove: text.confirmRemoveView,
  confirm: text.confirmRemove,
  cancel: text.cancel,
  isDefault: text.defaultView,
  setDefault: text.setDefaultView,
  remove: text.removeView,
  none: text.noSavedViews,
  nameLabel: text.viewName,
  saveOpen: text.saveView,
  submit: saveLabel.value,
}));

function resetChoices(): void {
  filtersOnly.value = false;
  pinIt.value = false;
}

function save(typed: string): string | null {
  const saved = typed.trim();
  try {
    const other = props.list.views.views.value.find((view) => view.name === saved && props.list.views.readOnly(view.name));
    if (other !== undefined) return fmt(text.viewReadOnly, { n: saved, owner: other.owner ?? "" });
    if (filtersOnly.value) props.list.views.saveFilters(typed, props.list.query);
    else props.list.views.save(typed, props.list.query);
    if (pinsNew.value && props.pins?.isPinned(pinOf(saved)) === false) props.pins.toggle(pinOf(saved));
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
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

function remove(viewName: string): void {
  // The user confirmed removing the view, so its pin goes with it.
  if (props.list.views.remove(viewName) !== null) props.pins?.remove(pinOf(viewName));
  const change = props.list.views.defaultChange.value;
  if (change !== null) {
    useToasts().push({ kind: "info", message: fmt(text.defaultMoved, { from: change.from, to: change.to }) });
    props.list.views.dismissDefaultChange();
  }
}
</script>

<template>
  <SavedEntriesMenu
    :entries="entries"
    :text="menuText"
    :with-pins="pins !== undefined"
    :save="save"
    @apply="list.applyView($event)"
    @set-default="list.views.setDefault($event)"
    @remove="remove"
    @form-closed="resetChoices"
  >
    <template #pin="{ entry }">
      <UiPinToggle
        v-if="pins && entry.filterLabel === undefined"
        data-view-pin
        :label="fmt(pins.isPinned(pinOf(entry.name)) ? text.unpinView : text.pinView, { n: entry.name })"
        :pinned="pins.isPinned(pinOf(entry.name))"
        :full="!pins.canPinMore.value"
        :full-text="fullText()"
        :busy="pins.busy.value"
        @toggle="pins.toggle(pinOf(entry.name))"
      />
    </template>
    <template #options>
      <label><input v-model="filtersOnly" type="checkbox" data-save-filter />{{ text.saveFiltersOnly }}</label>
      <label v-if="pins"><input v-model="pinIt" type="checkbox" data-save-pin :disabled="!canPin" />{{ text.savePinned }}</label>
    </template>
    <template #foot>
      <button v-if="entries.length > 0" type="button" class="ui-list__btn ui-views__item" data-manage-views aria-haspopup="dialog" @click="manage">
        {{ text.manageViews }}
      </button>
      <template v-if="tileName !== null">
        <button type="button" class="ui-list__btn ui-views__item" data-dashboard-add="count" @click="addTile(tileName, 'count')">{{ text.viewAddCount }}</button>
        <button type="button" class="ui-list__btn ui-views__item" data-dashboard-add="rows" @click="addTile(tileName, 'rows')">{{ text.viewAddRows }}</button>
      </template>
    </template>
    <template #after>
      <UiManageViewsDialog v-if="managed" v-model="managing" :list="list" :pins="pins" :share-targets="shareTargets" />
    </template>
  </SavedEntriesMenu>
</template>
