<script setup lang="ts">
import { ref } from "vue";
import { UiAccordion, UiCollapsible } from "@evocaslab/ui";

const current = ref<string | null>("a");
</script>

<template>
  <UiAccordion v-model="current">
    <UiCollapsible name="a"><template #title>Section A</template>Only one section is open at a time.</UiCollapsible>
    <UiCollapsible name="b"><template #title>Section B</template>Opening B closes A.</UiCollapsible>
    <UiCollapsible name="c"><template #title>Section C</template>Clicking the open one closes it.</UiCollapsible>
  </UiAccordion>
  <p>Open section: {{ current ?? "none" }}</p>
  <button type="button" @click="current = 'c'">Open C from code</button>
</template>
