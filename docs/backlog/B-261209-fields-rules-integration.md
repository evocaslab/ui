---
id: B-261209-fields-rules-integration
status: todo
requested: 2026-12-09
request: R-2612092002-78cd
area: components
size: m
priority: 0
---

# UiTextField, UiSelectField, UiDateField: a way to use them in a form that validates with rules

An app with about 50 Vuetify fields (`v-text-field`, `v-select`, `type="date"`, `type="number"`) in forms that validate
with `rules` arrays and `v-form` cannot move them to the shared fields in one step:

1. The shared fields take `error` / `errors` text, not `rules`, and do not register with a parent `v-form`
   (so `form.validate()`, `isValid` and the submit gating stop working). Wanted: a small `useFieldRules(rules)` helper
   (or a `rules` prop) returning the `error` text and a `validate()`, plus a documented recipe for gating a submit.
2. `UiSelectField` has no multiple mode with chips (the shipping-line filter) and no compact table-cell density
   (`density="compact"`, `hide-details`) for an editable preview table.
3. `UiQuantityField` models integer thousandths, a plain number (container count, tonnes, a rate) needs an integer or
   decimal variant: wanted `UiNumberField` with `min`, `max`, `step` and a numeric model.

Done when: each point has an API, a spec and a demo example; the app's item `B-261209-more-shared-ui` can then move
its forms field by field.
