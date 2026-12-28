// "@evocaslab/ui/pages": the page templates that need only Vue, for an app without Vuetify or vue-router (the main
// entry pulls both). `UiPageForm` (Vuetify's dialog) and `UiPageList` (the list engine) stay in the main entry.

export { default as UiPageBlock } from "../UiPageBlock.vue";
export { default as UiPageDashboard } from "../UiPageDashboard.vue";
export { default as UiPageDetail } from "../UiPageDetail.vue";
export { default as UiPageHeader } from "../UiPageHeader.vue";
export { default as UiPageReading } from "../UiPageReading.vue";
export type { PageAction, PageCrumb, PageDetailStatus, PageHeaderProps, PageHelp, PageSection, PageStatus } from "./pageHeader";
export { DEFAULT_PAGE_TEXT, uiPageConfigKey } from "./pageText";
export type { PageConfig, PageText } from "./pageText";
export { PAGE_TEXT_UK } from "./pageTextUk";
export { default as UiTextRow } from "../UiTextRow.vue";
export { queryStatus } from "./queryStatus";
