# fix/phone-width-stylesheet

- `e2e/phone-width.spec.ts` opens each page with `openStyled`: if the app root is still unstyled (`display: block`)
  after 10 s, the page is reloaded once. A second miss fails, and its message lists every stylesheet request with its
  status or failure. Under gate load, the root once kept its classes but had no Vuetify styles for 30 s
  (B-261126-phone-width-unstyled-root-flaky, R-2611260625-27d5).
- The spec keeps a trace on failure (`trace: "retain-on-failure"`), so the network tab shows the stylesheet request.
- Tests: `pnpm exec playwright test e2e/phone-width.spec.ts --repeat-each 5`.
