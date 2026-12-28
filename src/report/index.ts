// `@evocaslab/ui/report`: the parts of a read-only report page built without Vuetify or vue-router (a single HTML file
// that opens offline). A separate entry, so such a page does not carry the styles of the other parts.
// tests/activityEntry.test.ts walks this file's imports and fails if any of them reaches vuetify or vue-router.
// Every name here is also exported from the main entry.
export { default as UiAboutPanel } from "../UiAboutPanel.vue";
export type { AboutRow } from "../shell/aboutDiagnostics";
export type { VersionDetail } from "../shell/version";
export { default as UiDataTable } from "../UiDataTable.vue";
export type { DataTableColumn } from "../UiDataTable.vue";
export { default as UiSummaryChips } from "../UiSummaryChips.vue";
export type { SummaryChip } from "../shell/summaryChip";
export { default as UiStaleTabNotice } from "../UiStaleTabNotice.vue";
export { default as UiThemeSwitch } from "../UiThemeSwitch.vue";
export { useTheme } from "../theme/theme";
export type { Theme, ThemePreference, UseThemeOptions } from "../theme/theme";
