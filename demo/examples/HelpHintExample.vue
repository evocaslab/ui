<script setup lang="ts">
import { UiHelpHint, type HelpMedia } from "@evocaslab/ui";

// A 7 s clip of 7 KB and a still of the same scene, both made for this demo: no sound, no outside media.
const moving: HelpMedia = {
  src: new URL("../data/hint-clip.webm", import.meta.url).href,
  poster:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Cpath fill='%23eef1f5' d='M0 0h160v90H0z'/%3E%3Cpath fill='%23cfd6df' d='M8 8h56v74H8zM96 8h56v74H96z'/%3E%3Cpath fill='%232458c5' d='M16 30h40v26H16z'/%3E%3C/svg%3E",
  description: "A card is dragged from the left column to the right column.",
};
</script>

<template>
  <!-- Next to any label: the button is named "About Due date", the text is its description -->
  <p>
    <span>Due date</span>
    <UiHelpHint about="Due date" text="The day the task should be finished; overdue rows turn red." />
  </p>

  <!-- With `media`: a muted clip (or a still, without `src`) above the text; `description` says what it shows -->
  <p>
    <span>Moving cards</span>
    <UiHelpHint about="Moving cards" text="Drag a card to change its state." :media="moving" />
  </p>

  <!-- In a list definition, one `help` string per filter, quick filter, column or named sort renders the same hint:
       filters: [{ key: "status", label: "Status", kind: "select", help: "Only rows in this state.", options }]
       quickFilters: [{ key: "mine", label: "Mine", help: "Rows assigned to you.", filters: { owner: ["me"] } }]
       sorts: [{ key: "newest", label: "Newest first", help: "By creation time, newest on top." }] -->
</template>
