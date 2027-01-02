<script setup lang="ts">
import { computed } from "vue";

import { fmt } from "../lists/listText";
import SavedEntriesMenu from "../lists/SavedEntriesMenu.vue";
import type { MenuEntry, MenuText } from "../lists/savedEntriesMenu";
import { logTechnical, userCause } from "../lists/userError";
import { useShellText } from "../shell/shellText";
import { useToasts } from "../shell/toasts";

import { isLayout } from "./layout";
import type { Dashboard } from "./useDashboard";

/** The saved dashboards in the saved views' menu; the app's own is the fixed first entry (named "" here). */
const props = defineProps<{ dashboard: Dashboard }>();
const text = useShellText();

const entries = computed<MenuEntry[]>(() => {
  const { saved, active, defaultName, readOnly } = props.dashboard;
  return [
    { name: "", title: text.dashboardStandard, current: active.value === null, fixed: true },
    ...saved.value.map((entry) => ({
      name: entry.name,
      owner: readOnly(entry.name) ? (entry.owner ?? "") : undefined,
      current: active.value === entry.name,
      isDefault: defaultName.value === entry.name,
    })),
  ];
});

const menuText = computed<MenuText>(() => ({
  button: text.dashboardSaved,
  list: text.dashboardSavedList,
  sharedBy: text.dashboardSharedBy,
  confirmRemove: text.dashboardConfirmRemove,
  confirm: text.dashboardRemoveYes,
  cancel: text.dashboardCancel,
  isDefault: text.dashboardIsDefault,
  setDefault: text.dashboardSetDefault,
  remove: text.dashboardRemove,
  nameLabel: text.dashboardName,
  saveOpen: text.dashboardSaveAs,
  submit: text.dashboardSubmit,
}));

function save(typed: string): string | null {
  const name = typed.trim();
  const old = props.dashboard.saved.value.find((entry) => entry.name === name);
  if (old !== undefined && props.dashboard.readOnly(name)) return fmt(text.dashboardReadOnly, { n: name, owner: old.owner ?? "" });
  if (old !== undefined && !isLayout(old.layout)) return text.dashboardNewer;
  try {
    props.dashboard.saveAs(name);
    return null;
  } catch (error) {
    logTechnical(error, "UiDashboard");
    return userCause(error) || text.dashboardNotSaved;
  }
}

function remove(name: string): void {
  const change = props.dashboard.remove(name);
  if (change !== null) useToasts().push({ kind: "info", message: fmt(text.dashboardDefaultMoved, { from: change.from, to: change.to }) });
}
</script>

<template>
  <SavedEntriesMenu
    :entries="entries"
    :text="menuText"
    :no-save="!dashboard.editable.value"
    :save="save"
    @apply="dashboard.open($event === '' ? null : $event)"
    @set-default="dashboard.setDefault($event)"
    @remove="remove"
  />
</template>
