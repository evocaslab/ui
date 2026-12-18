import { computed, ref, useId, type ComputedRef, type Ref } from "vue";

/** Bump when the stored shape changes; old keys are then ignored, not migrated (the org's collapsibles practice). */
export const DEFAULT_DISCLOSURE_PREFIX = "disclosure.v1.";

export interface DisclosureOptions {
  /** Starts open when nothing is remembered. */
  defaultOpen?: boolean;
  /** Remember the state under this name (`<app>.<screen>.<section>`); no ids of people or items. */
  persistKey?: string;
  /** Key prefix in storage; set it to keep the choices an app saved before adopting the library (default `disclosure.v1.`). */
  storagePrefix?: string;
  storage?: Pick<Storage, "getItem" | "setItem">;
}

export interface Disclosure {
  open: Ref<boolean>;
  /** Id of the controlled region; the trigger's `aria-controls`. */
  regionId: string;
  triggerId: string;
  toggle: () => void;
  /** Open it for the user (an error, a search match); never closes what the user opened, never remembered. */
  reveal: () => void;
  /** Attributes for the trigger: a real button with `aria-expanded` and `aria-controls`. */
  triggerAttrs: ComputedRef<{ id: string; "aria-expanded": boolean; "aria-controls": string }>;
}

function defaultStorage(): Pick<Storage, "getItem" | "setItem"> | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

interface Store<T extends keyof Storage> {
  storage: Pick<Storage, T> | undefined;
  prefix: string;
}

function read(key: string, { storage, prefix }: Store<"getItem">): boolean | null {
  try {
    const raw = storage?.getItem(prefix + key);
    return raw === "1" ? true : raw === "0" ? false : null;
  } catch {
    return null;
  }
}

function write(key: string, value: boolean, { storage, prefix }: Store<"setItem">): void {
  try {
    storage?.setItem(prefix + key, value ? "1" : "0");
  } catch {
    // Private mode or a full quota: the choice lasts until the page closes.
  }
}

/** State and ARIA wiring of one disclosure (button + region); `UiCollapsible` is the ready-made shell around it. */
export function useDisclosure(options: DisclosureOptions = {}): Disclosure {
  const storage = options.storage ?? defaultStorage();
  const { persistKey } = options;
  const prefix = options.storagePrefix ?? DEFAULT_DISCLOSURE_PREFIX;
  const remembered = persistKey === undefined ? null : read(persistKey, { storage, prefix });
  const open = ref(remembered ?? options.defaultOpen ?? false);
  const id = useId();
  const regionId = `${id}-region`;
  const triggerId = `${id}-trigger`;

  // Only a user toggle is remembered: `reveal()` is the app opening it, which must not stick.
  function toggle(): void {
    open.value = !open.value;
    if (persistKey !== undefined) write(persistKey, open.value, { storage, prefix });
  }
  function reveal(): void {
    open.value = true;
  }
  const triggerAttrs = computed(() => ({ id: triggerId, "aria-expanded": open.value, "aria-controls": regionId }));
  return { open, regionId, triggerId, toggle, reveal, triggerAttrs };
}
