<script setup lang="ts">
import { ref } from "vue";
import { UiPageHelp } from "@evocaslab/ui";
import type { PageHelpDefinition } from "@evocaslab/ui";

// One definition per page: here two pages, switched by a button. An app reads it from the route (`route.meta.help`).
const pages: Record<string, PageHelpDefinition | undefined> = {
  tasks: {
    title: "Help: Tasks",
    intro: "Find, open and finish your tasks.",
    sections: [
      { heading: "Finding tasks", items: ["Type in the search box.", "Use the filters to show only what you need now."] },
      { heading: "Keys", items: ["Press F1 to open this help from anywhere on the page.", "Press Esc to close it."] },
    ],
  },
  about: undefined,
};
const page = ref<"tasks" | "about">("tasks");
</script>

<template>
  <!-- Put the button in the shell's `tools` or `actions` slot; without help it is not shown and F1 does nothing. -->
  <UiPageHelp :help="pages[page]" />
  <v-btn @click="page = page === 'tasks' ? 'about' : 'tasks'">Switch to the {{ page === "tasks" ? "page without help" : "Tasks page" }}</v-btn>
  <p>Current page: {{ page }}. Press F1 (not while typing in a field).</p>
</template>
