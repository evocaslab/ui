import type { InjectionKey } from "vue";

/** Apart from shellText.ts, so a part that needs one word does not bring every text of the shell into its entry. */
export interface WorkingConfig {
  text?: { working?: string };
}

/** The key of `ShellConfig` (shellText.ts): `app.provide(uiShellConfigKey, { text: { working: "Виконується…" } })`. */
export const uiShellConfigKey: InjectionKey<WorkingConfig> = Symbol("uiShellConfig");

export const DEFAULT_WORKING = "Working…";
