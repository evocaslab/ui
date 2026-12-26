import type { InjectionKey } from "vue";

import type { ShellConfig } from "./shellText";

/** Apart from shellText.ts, so a part that needs one word does not bring every text of the shell into its entry. */

/** `app.provide(uiShellConfigKey, { text: { reload: "Оновити" } })` translates every app-shell component. */
export const uiShellConfigKey: InjectionKey<ShellConfig> = Symbol("uiShellConfig");

export const DEFAULT_WORKING = "Working…";
