<script setup lang="ts">
/**
 * A section heading of a docs page with a "#" link to itself (`#/<slug>#<id>`), so a reader can copy or share a link
 * to that section. The link's name says where it goes ("Link to Keyboard"); the global focus ring shows on it.
 */
withDefaults(defineProps<{ id: string; label: string; level?: 2 | 3 }>(), { level: 2 });
</script>

<template>
  <component :is="`h${level}`" :id="id" class="section-heading">
    <slot />
    <RouterLink :to="{ hash: `#${id}` }" class="anchor" :aria-label="`Link to ${label}`">#</RouterLink>
  </component>
</template>

<style scoped>
.section-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.anchor {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  /* A 44 px target that does not make the heading taller than its text line (the page layout stays put). */
  margin-block: -8px;
  color: inherit;
  text-decoration: none;
  opacity: 0.6;
}
.anchor:hover,
.anchor:focus-visible {
  opacity: 1;
  text-decoration: underline;
}
</style>
