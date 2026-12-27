# A tab left open across a deploy

An app with lazy pages (`component: () => import(…)`) has one failure that no test of a single build shows. A tab stays
open, a new build replaces the files, and the next page the person opens cannot load: its script or stylesheet is gone.
The click seems to do nothing.

`reloadOnStaleRoute(router)` handles the navigation: it loads the asked page from the server, so the tab moves to the
new build and the person arrives where they wanted to go.

- One reload per page until a navigation succeeds, so a page that is really broken cannot loop.
- No reload while the browser is offline: it would replace the running app with the browser's error page.
- Any other error is left to the app.

It does not replace the "Update available" notice (`UiUpdatePrompt` with `useUpdateCheck`), which lets the person
choose the moment. This is for the click that would otherwise fail before they chose.

## Adopting it

An app without any handling adds one line where it creates its router:

```ts
import { reloadOnStaleRoute } from "@evocaslab/ui";
import { createRouter, createWebHistory } from "vue-router";

export function createAppRouter(history = createWebHistory(import.meta.env.BASE_URL)) {
  const router = createRouter({ history, routes });
  reloadOnStaleRoute(router);
  return router;
}
```

An app that already has its own `router.onError` for this deletes that handler, its `afterEach` that clears the mark,
its error test and their specs, and keeps only the call. A key of its own keeps a tab that is mid-reload guarded across
the change:

```ts
reloadOnStaleRoute(router, { storageKey: "myapp.reloadedFor" });
```

The server should answer a missing build file with `404`, not with the app's `index.html`, and serve `index.html` with
`no-cache`, so the reload reads the new build. An app whose service worker precaches every page's files does not need
this: the old files stay until the person accepts the update.
