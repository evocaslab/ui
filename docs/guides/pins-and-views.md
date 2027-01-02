# Add pins and saved views to your app

A list page has saved views by itself. Pins take one `usePins` and one `usePinnedPages` call in the app's root.
Live example: the "pins" demo page (`demo/examples/PinnedListExample.vue`).

## 1. The app root

```ts
import { usePinnedPages, usePins } from "@evocaslab/ui";

const pins = usePins(pinsStore, { max: 8 }); // no store: this browser
const pinned = usePinnedPages({ pins, nav: groups, lists: [{ id: "jobs", to: "/jobs" }], can });
provide("pins", pins);
```

```vue
<UiAppShell :pinned="pinned" :path="route.path">
  <template #nav="{ collapsed }"><UiNav :groups="groups" :url="route.fullPath" :collapsed="collapsed" :can="can" label="Main" /></template>
  <RouterView />
</UiAppShell>
<UiCommandPalette v-model="palette" :commands="[...pinned.commands.value, ...commands]" />
```

- `nav` is the menu's own definition (`defineNav`): it names the pinned pages, and `can` hides a pin whose page the
  user may not open.
- `lists` names each list whose views can be pinned: the list definition's `id`, its route, and its `urlPrefix`.
- A pin of a page is the menu entry's id (`"jobs"`). To keep some query keys in it, give `pinnableKeys(id)`.

## 2. A list page

```ts
const list = useList(definition, { rows, total }, { viewsStore });
const pins = inject<Pins>("pins");
```

```vue
<UiPageList title="Jobs" :list="list" :pins="pins" pin="jobs" />
```

`pins` adds the pin button to each saved view; `pin` adds the page's pin button to the heading. Add `compact` to keep
the saved views and the layout behind one "View" button, so the controls stay on one row; on a phone the toolbar already
folds to search, Filters and More.

## 3. A server store (pins and views follow the user to every device)

Without stores, both live in this browser's `localStorage`. An app with its own API implements two small interfaces;
the library never calls a server itself.

```ts
interface PinsStore {
  read: () => MaybePromise<Pin[]>; // Pin = { location: string; label?: string }
  write: (pins: Pin[], version?: string) => MaybePromise<{ version?: string } | void>;
}

interface SavedViewsStore {
  read: (listId: string) => MaybePromise<SavedView[]>;
  write: (listId: string, views: SavedView[], version?: string) => MaybePromise<{ version?: string } | void>;
  readDefault?: (listId: string) => MaybePromise<string | null>;
  writeDefault?: (listId: string, name: string | null) => MaybePromise<void>;
}
```

The server must:

- keep both per user, and check the user on every call;
- store the whole list it is given, in order (order, rename and removal need no calls of their own);
- treat `location` and a view's `name` as the user's text: limit their length and the number of entries, never follow
  them as a URL;
- optionally return a `version` from `write` and reject a write carrying an old one: the library then reads again, so
  another device's change shows;
- keep unknown fields of a `SavedView` as they are, so a newer library loses nothing.

Reading may be slow or fail: pins stay hidden until `read` resolves, and `pins.error` holds a failed read or write for
the app to show.

## 4. A view that was removed on another device

A pin of a removed view opens the list and changes nothing. To mark it as gone, pass `isAccessible(location)` to
`usePinnedPages` and answer `"gone"` from your own data (`parseViewPin(location)` gives the list and the name). The
menu then strikes it through and offers to remove it.
