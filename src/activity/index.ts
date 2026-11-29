// `@evocaslab/ui/activity`: the parts an app without Vuetify or vue-router can use (a Tauri desktop app, a plain
// Vue page). tests/activityEntry.test.ts walks this file's imports and fails if any of them reaches vuetify or
// vue-router. Every name here is also exported from the main entry.
export { default as UiActivityLog } from "../UiActivityLog.vue";
export { default as UiStatusBar } from "../UiStatusBar.vue";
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
// The toast host and copy button read their texts from this config; provide it to translate them.
export { DEFAULT_SHELL_TEXT, uiShellConfigKey } from "../shell/shellText";
export type { ShellConfig, ShellText } from "../shell/shellText";
