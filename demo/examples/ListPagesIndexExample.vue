<script setup lang="ts">
// An index of the list pages by what a reader wants to do. Each link is a plain router link to a demo page.
interface Entry {
  slug: string;
  label: string;
  note: string;
}
interface Task {
  id: string;
  title: string;
  entries: readonly Entry[];
}

const tasks: readonly Task[] = [
  {
    id: "show-rows",
    title: "Show rows",
    entries: [
      { slug: "list-engine", label: "defineList, useList", note: "One definition for columns, filters and sort." },
      { slug: "list-client-rows", label: "useClientList", note: "Rows you already hold in memory." },
      { slug: "list-views", label: "UiListToolbar, UiListView", note: "The toolbar and the table or cards." },
      { slug: "list-table", label: "Table features, paging", note: "Sticky header, pinned columns, pages." },
      { slug: "list-layouts", label: "Layout registry", note: "Table, cards and your own layouts." },
      { slug: "list-performance", label: "10 000 rows", note: "Virtual rows keep a large list smooth." },
      { slug: "list-dashboard", label: "UiListDashboard", note: "Widgets over the same filters." },
      { slug: "list-widget", label: "UiListWidget", note: "The top rows of a list on a dashboard." },
      { slug: "list-helpers", label: "Table parts", note: "Parts for a table the page manages itself." },
    ],
  },
  {
    id: "filter-sort",
    title: "Filter and sort",
    entries: [
      { slug: "list-toolbar-parts", label: "Filters panel, quick filters", note: "Chips with counts and one panel." },
      { slug: "list-helpers", label: "UiSortChips", note: "Multi-level sort chips." },
    ],
  },
  {
    id: "save-view",
    title: "Save a view",
    entries: [{ slug: "list-views", label: "Saved views", note: "Name a filter, sort and layout and come back to it." }],
  },
  {
    id: "export",
    title: "Export",
    entries: [{ slug: "list-export", label: "UiListExport", note: "CSV of the shown rows or all matching." }],
  },
  {
    id: "edit-in-place",
    title: "Edit in place",
    entries: [{ slug: "list-group-edit", label: "Groups, inline edit, bulk results", note: "A cell edit button and bulk actions." }],
  },
  {
    id: "text",
    title: "Change the wording",
    entries: [{ slug: "list-text", label: "useListText", note: "Texts and language of every list part." }],
  },
];
</script>

<template>
  <div class="list-pages-index">
    <section v-for="task in tasks" :key="task.id" :aria-labelledby="`lpi-${task.id}`">
      <h3 :id="`lpi-${task.id}`">{{ task.title }}</h3>
      <ul>
        <li v-for="entry in task.entries" :key="entry.slug">
          <router-link :to="`/${entry.slug}`">{{ entry.label }}</router-link>
          <span> — {{ entry.note }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
