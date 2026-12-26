<script setup lang="ts">
import "./collapsible.css";

/**
 * Sections shown as one list: one frame, a line between the rows, any number of them open (the org's `collapsibles`
 * practice). Its children are `UiCollapsible` rows, a component that is one (`UiThemePanel` with `collapsible`), or other
 * content, which gets the rows' padding; put a `<fieldset>` in a `<div>`, because its legend would cut the line. It adds
 * no role and no state: each section keeps its own. `UiAccordion` has the same look and keeps one section open.
 */
</script>

<template>
  <div class="ui-collapsible-group"><slot /></div>
</template>
