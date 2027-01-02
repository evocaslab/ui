# A whole list screen with no CSS of your own

A list screen is ready parts and your data. The app writes no CSS for it: no `<style>`, no utility classes, no rule that
reaches into a `ui-` class. Live example: `#/full/list` on the docs site, source `demo/full/List.vue`
(`tests/listScreenExample.test.ts` keeps it free of CSS).

## The screen

```ts
const list = useClientList(
  defineList<Order>({
    id: "orders",
    rowId: (order) => order.id,
    columns: [
      { key: "title", label: "Order", sortable: true, pinned: true },
      { key: "customer", label: "Customer", sortable: true },
    ],
    filters: [{ key: "status", label: "Status", kind: "multi", options: statuses }],
    rowActions: [{ key: "send", label: "Send", run: send }],
  }),
  orders,
);
const pins = usePins();
const pinned = usePinnedPages({ pins, nav: groups, lists: [{ id: "orders", to: "/orders" }] });
```

```vue
<UiAppShell title="Orders" :path="route.path" :pinned="pinned">
  <template #nav="{ collapsed }"><UiNav :groups="groups" :url="route.path" label="Main" :collapsed="collapsed" /></template>
  <UiPageList title="Orders" :action="{ label: 'Add an order' }" :list="list" :pins="pins" pin="orders" compact @action="add" />
  <UiToastHost />
</UiAppShell>
```

The shell sets the page's edges, `UiPageList` the heading, toolbar, rows, paging and every state, on a phone too.

## What an app sets

- **Data**: the rows, the list definition (columns, filters, row actions) and the menu (`defineNav`).
- **Features**: what is on, by props and options: `compact`, `pins`, `no-toolbar`, `no-paging`, `layouts`, `viewsStore`.
- **Texts**: titles and labels, and the library's own words in another language (`LIST_TEXT_UK`, or your `ListText`).
- **Brand tokens**, once on `:root`: the colours (`--ui-primary`, `--ui-on-primary`, `--ui-surface`, `--ui-ink`),
  `--ui-control-radius`, and `--ui-list-control-h` when the list controls have to match taller fields beside them.

Anything else that needs a rule in the app is a gap in the library: report it here instead of styling around it.

## Weight of the controls

One screen has one main button, the page's `action`. Toolbar buttons are quiet, a border means a field to fill in, a
chevron means a menu, and a menu shows a main button only while its form is open. Controls in one row share one height
(`--ui-list-control-h`, 2.5rem; 2.75rem inside a menu).
