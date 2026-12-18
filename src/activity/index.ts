// `@evocaslab/ui/activity`: the parts an app without Vuetify or vue-router can use (a Tauri desktop app, a plain
// Vue page). tests/activityEntry.test.ts walks this file's imports and fails if any of them reaches vuetify or
// vue-router. Every name here is also exported from the main entry.
export { default as UiActivityLog } from "../UiActivityLog.vue";
export { default as UiStatusBar } from "../UiStatusBar.vue";
export { default as UiTabs } from "../UiTabs.vue";
export type { UiTabItem } from "../tabItem";
export { default as UiAboutPanel } from "../UiAboutPanel.vue";
export type { AboutRow } from "../shell/aboutDiagnostics";
export type { ChangelogEntry, ChangelogItem } from "../shell/changelog";
export type { ProblemReportSource } from "../shell/problemReport";
export type { VersionDetail } from "../shell/version";
export { default as UiLoadSection } from "../UiLoadSection.vue";
export { default as UiErrorSnack } from "../UiErrorSnack.vue";
export { activityText, createActivityLog } from "./activityLog";
export type { ActivityEntry, ActivityInput, ActivityLevel, ActivityLog, ActivityLogOptions, ActivityTextOptions } from "./activityLog";
export { DEFAULT_ACTIVITY_LABELS } from "./activityLabels";
export type { ActivityLogLabels } from "./activityLabels";
export type { StatusBarItem, StatusTone } from "./statusBar";
export { default as UiToastHost } from "../UiToastHost.vue";
export { createToasts, useToasts } from "../shell/toasts";
export type { Toast, ToastInput, ToastKind, ToastOptions, Toasts } from "../shell/toasts";
export { default as UiCopyButton } from "../UiCopyButton.vue";
export { copyText } from "../shell/clipboard";
// Provide this config to translate the shared shell text.
export { DEFAULT_SHELL_TEXT, uiShellConfigKey } from "../shell/shellText";
export type { ShellConfig, ShellText } from "../shell/shellText";
