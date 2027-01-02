<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";

import { defineList, defineNav, UiAppShell, UiCommandPalette, UiNav, UiPageList, useClientList, usePinnedPages, usePins } from "@evocaslab/ui";

interface Job {
  id: string;
  title: string;
  owner: string;
  status: string;
}

const subjects = ["Check the pump", "Order filters", "Repaint the railing", "Replace a lamp", "Clear the drain", "Test the alarm"];
const owners = ["Alex", "Sam", "Kim"];
const jobs = ref<Job[]>(
  Array.from({ length: 64 }, (_, index) => ({
    id: String(index + 1),
    title: `${subjects[index % subjects.length] ?? ""}, site ${String((index % 9) + 1)}`,
    owner: owners[index % owners.length] ?? "",
    status: index % 4 === 0 ? "done" : "open",
  })),
);
const choices = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

const definition = defineList<Job>({
  id: "demo.jobs",
  urlPrefix: "job.",
  rowId: (job) => job.id,
  pageSize: 10,
  columns: [
    { key: "title", label: "Job", pinned: true, sortable: true },
    { key: "owner", label: "Owner", sortable: true },
    { key: "status", label: "Status", sortable: true },
  ],
  filters: [
    { key: "status", label: "Status", kind: "multi", options: choices(["open", "done"]) },
    { key: "owner", label: "Owner", kind: "multi", options: choices(owners) },
  ],
});

// One `useList` call: search, filters, sort, pages and saved views (kept in this browser unless `viewsStore` is given).
const list = useClientList(definition, jobs);

// An app uses the route of each page; this demo has the one page it stands on.
const path = useRoute().path;
const nav = defineNav([{ id: "work", label: "Work", items: [{ id: "jobs", label: "Jobs", to: path }] }]);

// Pins are kept in this browser; pass `usePins` your own store to keep them per user on the server.
const pins = usePins(undefined, { max: 8 });
const pinned = usePinnedPages({ pins, nav, lists: [{ id: definition.id, to: path, urlPrefix: "job." }] });
const palette = ref(false);
const commands = computed(() => pinned.commands.value);
</script>

<template>
  <div class="shell-frame" style="--ui-shell-h: 40rem; height: 40rem; overflow: auto; border: 1px solid currentColor">
    <UiAppShell embedded main-id="demo-pinned-main" title="Jobs" :pinned="pinned" persist-key="demo.pinned" search @search="palette = true">
      <template #nav="{ collapsed }">
        <UiNav :groups="nav" :url="path" label="Demo pages" :collapsed="collapsed" />
      </template>
      <UiPageList title="Jobs" :list="list" :pins="pins" pin="jobs" compact />
    </UiAppShell>
  </div>
  <UiCommandPalette v-model="palette" :commands="commands" title="Go to" />
</template>
