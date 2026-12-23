<script setup lang="ts">
import { ref } from "vue";
import { UiCollapsible } from "@evocaslab/ui";

const open = ref(false);
const hasError = ref(false);
const added = ref(0);
</script>

<template>
  <!-- Plain section, closed by default -->
  <UiCollapsible>
    <template #title>Plain section</template>
    The body stays mounted while collapsed, so typed values survive.
    <label>Name <input class="demo-input" name="name" /></label>
  </UiCollapsible>

  <!-- Variants: card (bordered, tinted header) and link (text-style trigger) -->
  <UiCollapsible variant="card"><template #title>Card variant</template>A bordered section with a tinted header.</UiCollapsible>
  <UiCollapsible variant="link"><template #title>Link variant: show more</template>Text-style trigger for small extras.</UiCollapsible>

  <!-- Actions beside the trigger: outside the button and the heading, so clicking one never toggles the section -->
  <UiCollapsible variant="card" :heading-level="3">
    <template #title>Section with actions</template>
    <template #actions><button type="button" @click="added += 1">Add item</button></template>
    Items added: {{ added }}
  </UiCollapsible>

  <!-- Concentric corners: the inner radius follows the card's padding and stops at --ui-inner-radius-min -->
  <div
    v-for="padding in ['0.25rem', '1.5rem']"
    :key="padding"
    :style="{ '--ui-card-padding': padding, padding, border: '1px solid currentColor', borderRadius: 'var(--ui-card-radius, 8px)' }"
  >
    <div
      :style="{
        padding: '0.5rem',
        background: 'color-mix(in srgb, currentColor 12%, transparent)',
        borderRadius:
          'max(var(--ui-inner-radius-min, 0.25rem), calc(var(--ui-card-radius, 8px) - var(--ui-card-padding) - var(--ui-card-border-width, 1px)))',
      }"
    >
      Nested box, {{ padding === "0.25rem" ? "tight" : "roomy" }} padding ({{ padding }})
    </div>
  </div>

  <!-- Title is a heading (the button sits inside it); the title slot knows the state -->
  <UiCollapsible v-model="open" :heading-level="3">
    <template #title="{ open: isOpen }">Heading level 3 ({{ isOpen ? "open" : "closed" }})</template>
    v-model: {{ open }}
  </UiCollapsible>

  <!-- Lazy: the body is not mounted until the first open -->
  <UiCollapsible lazy>
    <template #title>Lazy body</template>
    Mounted on first open.
  </UiCollapsible>

  <!-- The user's choice is remembered in localStorage under this key -->
  <!-- storage-prefix keeps the choices an app saved before it adopted the library -->
  <UiCollapsible persist-key="demo.collapsible.help" storage-prefix="demo.disclosure.v1.">
    <template #title>Remembered (reload the page)</template>
    Open or close me, then reload.
  </UiCollapsible>

  <!-- reveal opens it for the user (an error, a search match) and never closes it -->
  <UiCollapsible :reveal="hasError">
    <template #title>Revealed by an error</template>
    The form below has a problem.
  </UiCollapsible>
  <button type="button" @click="hasError = !hasError">Toggle error (reveal={{ hasError }})</button>
</template>
