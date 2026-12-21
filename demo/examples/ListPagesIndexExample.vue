<script setup lang="ts">
// Which list page to open for which task. Hash links are the demo's own routing (see ScreenGuideExample).
const tasks = [
  {
    title: "Show rows",
    pages: [
      { slug: "list-client-rows", text: "Rows already in memory: search, filter, sort and page them locally." },
      { slug: "list-table", text: "The table: sticky header, resizable columns, selection and paging." },
      { slug: "list-layouts", text: "Switch a list between table, cards and other layouts." },
      { slug: "list-helpers", text: "The small parts: data table, columns menu, sort chips, row actions." },
      { slug: "list-performance", text: "A list of 10 000 rows that stays fast." },
    ],
  },
  {
    title: "Filter and sort",
    pages: [
      { slug: "list-engine", text: "Define a list once: columns, filters, sort, actions and URL state." },
      { slug: "list-toolbar-parts", text: "Filters panel, quick filters and the views menu." },
    ],
  },
  {
    title: "Save a view",
    pages: [{ slug: "list-views", text: "Save, share and restore a filter and layout; the toolbar and the list view." }],
  },
  {
    title: "Export",
    pages: [{ slug: "list-export", text: "Export the rows in view, the selected rows or all matches." }],
  },
  {
    title: "Edit in place",
    pages: [{ slug: "list-group-edit", text: "Group rows, edit a cell inline and see bulk results." }],
  },
  {
    title: "Also",
    pages: [
      { slug: "list-dashboard", text: "Show a list as a dashboard of widgets." },
      { slug: "list-text", text: "Change the words a list shows, per app and language." },
    ],
  },
];
</script>

<template>
  <nav aria-label="List pages by task">
    <section v-for="task in tasks" :key="task.title">
      <h3>{{ task.title }}</h3>
      <ul>
        <li v-for="page in task.pages" :key="page.slug">
          <a :href="`#/${page.slug}`">{{ page.slug }}</a>: {{ page.text }}
        </li>
      </ul>
    </section>
  </nav>
</template>
