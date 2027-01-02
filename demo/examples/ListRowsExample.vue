<script setup lang="ts">
import { provide, ref } from "vue";

import { defineList, rowsLayout, tableLayout, uiListConfigKey, UiPageList, useClientList } from "@evocaslab/ui";

interface Recipe {
  id: string;
  title: string;
}

const titles = [
  "Apple cake", "Barley soup", "Beetroot salad", "Carrot bread", "Cheese pie", "Chickpea stew", "Cold cucumber soup",
  "Fish cakes", "Green bean salad", "Lentil soup", "Mushroom pasta", "Oat biscuits", "Onion tart", "Pea soup",
  "Plum dumplings", "Potato pancakes", "Pumpkin porridge", "Rice pudding", "Roast peppers", "Spinach pie",
];
const recipes = ref<Recipe[]>(titles.map((title, index) => ({ id: String(index + 1), title })));
const said = ref("Open a recipe or pin it.");

// Two lists on one page: name this one's search area, so a screen reader can tell them apart.
provide(uiListConfigKey, { text: { groupFind: "Find a recipe" } });

// Rows are a title, a quiet second line for the other columns (none here) and quiet actions. A table list shows as these
// rows on a phone by itself; `urlView.default` starts with them on a wide screen too.
const list = useClientList(
  defineList<Recipe>({
    id: "demo.rows",
    rowId: (recipe) => recipe.id,
    columns: [{ key: "title", label: "Title", pinned: true, sortable: true }],
    layouts: [rowsLayout, tableLayout],
    urlView: { key: "recipes-layout", default: () => "rows" },
    pageSizes: [20, 50],
    pageSize: 20,
    rowActions: [{ key: "pin", label: "Pin", run: (recipe) => (said.value = `Pinned ${recipe.title}`) }],
  }),
  recipes,
);
</script>

<template>
  <UiPageList title="Recipes" :heading-level="2" :list="list" compact @row-click="said = `Opened ${$event.title}`" />
  <p role="status">{{ said }}</p>
</template>
