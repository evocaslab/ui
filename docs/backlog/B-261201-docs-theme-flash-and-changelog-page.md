---
id: B-261201-docs-theme-flash-and-changelog-page
status: later
requested: 2026-12-01
request: R-2612011241-a810
area: docs
priority: -5
size: s
---

# Docs site: no light flash for a dark reader, changelog inside the site

Left from the docs-site branch `docs/docs-site-improvements`:

- The site now remembers the theme (`useTheme`, key `ui-demo.theme.v1`), but it is applied when the app mounts, so a
  dark reader sees a light frame first. A tiny inline script in `demo/index.html` that sets `data-theme` before the
  CSS loads would fix it, but the public build's CSP is `script-src 'self'`: the script needs its sha256 hash in the
  meta CSP (`demo/vite.config.ts`, checked by `scripts/docs/check_site.sh`) or an external file.
- The "Changelog" link opens `CHANGELOG.md` on GitHub. A `#/changelog` page rendering the file (Markdown to HTML at
  build time, no runtime fetch) would keep readers in the site and let "What changed in 0.63" be a deep link.

Done when: a Playwright check loads the site with `ui-demo.theme.v1=dark` and the first screenshot is dark; and/or
`#/changelog` shows the Unreleased and latest sections with ids per version.
