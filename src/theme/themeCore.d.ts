export declare const THEME_KEY: string;
export declare function parsePreference(raw: unknown): "light" | "dark" | "system" | undefined;
export declare function resolveTheme(preference: "light" | "dark" | "system", prefersDark: boolean): "light" | "dark";
export declare function readPreference(storage: Pick<Storage, "getItem"> | undefined, key: string): "light" | "dark" | "system" | undefined;
export declare function applyThemeTo(root: HTMLElement, preference: "light" | "dark" | "system", prefersDark: boolean): "light" | "dark";
