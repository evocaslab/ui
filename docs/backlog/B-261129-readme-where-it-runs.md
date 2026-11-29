---
id: B-261129-readme-where-it-runs
status: todo
requested: 2026-11-29
area: docs
size: s
priority: 5
request: R-2611291015-14b9
---

# README: say where the shared UI can be used

The maintainer (R-2611291015-14b9) asked the README to list the places: web pages and apps, Tauri desktop GUI, offline
single-file HTML documents, WXT browser extensions. Candidates to check before listing them: Tauri mobile or
Capacitor, VitePress docs sites, embeddable widgets, Electron. Each place gets its constraints (offline-inlined fonts
and assets, extension CSP, no CDN).

**Done when.**

- A "Where it runs" README section lists each place with one line on its constraints and a link to an example or test.
- A place with no example is marked "not tried yet".
