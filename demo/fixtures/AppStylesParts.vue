<script setup lang="ts">
// The library's parts with buttons, fields and links, and nothing of an app's own: e2e/app-styles.spec.ts takes their
// picture, adds hostile element rules in `@layer app-base` and takes it again.
import { ref } from "vue";

import {
  defineList,
  UiActionButton,
  UiCheckboxField,
  UiChipFilter,
  UiCollapsible,
  UiCopyButton,
  UiExternalLink,
  UiIconButton,
  UiListPaging,
  UiListToolbar,
  UiListView,
  UiNumberField,
  UiPasswordField,
  UiPinToggle,
  UiSelectField,
  UiTabs,
  UiTextField,
  useList,
} from "../../src/index";

interface Row {
  id: string;
  title: string;
}

const rows = ref<readonly Row[]>([
  { id: "1", title: "Flour" },
  { id: "2", title: "Milk" },
]);
const list = useList(
  defineList<Row>({
    id: "demo.app-styles",
    rowId: (row) => row.id,
    columns: [
      { key: "id", label: "Id" },
      { key: "title", label: "Title" },
    ],
    rowActions: [
      { key: "edit", label: "Edit", run: () => undefined },
      { key: "delete", label: "Delete", destructive: true, run: () => undefined },
    ],
    selectable: true,
  }),
  { rows, total: ref(2) },
);

const text = ref("Flour");
const secret = ref("correct horse");
const count = ref<number | null>(3);
const unit = ref("g");
const units = [
  { value: "g", title: "g" },
  { value: "ml", title: "ml" },
];
const checked = ref(true);
const tab = ref("one");
const tabs = [
  { id: "one", label: "One" },
  { id: "two", label: "Two" },
];
const skill = ref<string | null>(null);
const skills = [{ id: "web", label: "Web" }];
const items = [{ id: "vue", label: "Vue", group: "web", detail: "Components." }];
const pinned = ref(false);
</script>

<template>
  <div data-parts style="display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 12px">
    <div style="display: flex; flex-wrap: wrap; gap: 8px">
      <UiActionButton>Plain</UiActionButton>
      <UiActionButton variant="primary">Primary</UiActionButton>
      <UiActionButton variant="danger">Danger</UiActionButton>
      <UiActionButton disabled>Off</UiActionButton>
      <UiIconButton icon="edit" name="Edit" tip="Edit the row" />
      <UiCopyButton value="x" label="Copy the id" text="Copy" />
      <UiPinToggle :pinned="pinned" label="Flour" />
      <UiExternalLink href="https://example.com/">A link</UiExternalLink>
    </div>
    <UiTextField v-model="text" label="Name" />
    <UiPasswordField v-model="secret" label="Password" />
    <UiNumberField v-model="count" label="Count" />
    <UiSelectField v-model="unit" label="Unit" :options="units" />
    <UiCheckboxField v-model="checked" label="In stock" />
    <UiTabs v-model="tab" :tabs="tabs" label="Views" :panels="false" />
    <UiCollapsible>
      <template #title>Details</template>
      More.
    </UiCollapsible>
    <UiChipFilter v-model="skill" label="Skills" :groups="skills" :items="items" />
    <UiListToolbar :list="list" />
    <UiListView :list="list" label="Stock" />
    <UiListPaging :list="list" />
  </div>
</template>
