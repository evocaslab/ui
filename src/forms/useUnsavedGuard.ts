import { computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from "vue";

import { resolveLeaveRegistrar, type LeaveRegistrar } from "./unsavedLeave";

export interface UnsavedGuard {
  /** The form differs from what it showed when the dialog opened (or when the page form was last saved). */
  dirty: ComputedRef<boolean>;
  /** True while the "discard changes?" question is on screen. */
  confirming: Ref<boolean>;
  /** Bind to the dialog: `:model-value="open" @update:model-value="guard.update"`. */
  update: (value: boolean) => void;
  /** Cancel / close buttons: close at once, or ask first when the form changed. */
  requestClose: () => void;
  /** The answer "Discard": close without saving (a page form: leave, the pending route change goes on). */
  discard: () => void;
  /** The answer "Keep editing": back to the form. */
  keepEditing: () => void;
  /** Take the current values as the clean state (data that arrived or was saved after the dialog opened). */
  rebase: () => void;
  /** The draft kept for `draftKey` after an interrupted edit (a reload, a crash), or undefined. Call it when the form opens. */
  restoreDraft: <T = unknown>() => T | undefined;
  /** Forget the kept draft. Done for you on save, close and discard. */
  clearDraft: () => void;
}

/** A page form's guard: `rebase` is also "saved", and there is no dialog to close. */
export type FormGuard = UnsavedGuard;

export interface GuardOptions {
  /**
   * Keep what the user typed in localStorage while the form is dirty, so a tab close, a crash or a version reload
   * (`UiUpdatePrompt`) does not lose it. Never put a secret (a password) into the guarded model when this is set.
   */
  draftKey?: string;
  /** Maps the model to what may be kept as a draft: drop secrets and anything that should not outlive the tab. */
  redact?: (model: unknown) => unknown;
  /** Route-change hook: default is the app's `unsavedLeaveKey`, else vue-router when installed; `false` for none. */
  leave?: LeaveRegistrar | false;
}

export const DRAFT_PREFIX = "ui.draft.";
const DRAFT_VERSION = 1;
/** A draft older than this is dropped when read: form data must not stay in localStorage forever. */
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    // Private mode or blocked site data: the guard still works, only the draft is lost.
    return undefined;
  }
}

function readDraft<T>(key: string): T | undefined {
  try {
    const raw = storage()?.getItem(DRAFT_PREFIX + key);
    if (raw === null || raw === undefined) return undefined;
    const parsed = JSON.parse(raw) as { v?: number; at?: number; data?: T };
    if (parsed.v !== DRAFT_VERSION) return undefined;
    if (typeof parsed.at !== "number" || Date.now() - parsed.at > DRAFT_MAX_AGE_MS) {
      removeDraft(key);
      return undefined;
    }
    return parsed.data;
  } catch {
    return undefined;
  }
}

function writeDraft(key: string, data: unknown): void {
  try {
    storage()?.setItem(DRAFT_PREFIX + key, JSON.stringify({ v: DRAFT_VERSION, at: Date.now(), data }));
  } catch {
    // Quota exceeded: skip the draft, never break typing.
  }
}

function removeDraft(key: string): void {
  try {
    storage()?.removeItem(DRAFT_PREFIX + key);
  } catch {
    // Nothing to remove when storage is blocked.
  }
}

/** What the guard's watchers and actions share. */
interface GuardState {
  active: Ref<boolean>;
  snapshot: Ref<string>;
  confirming: Ref<boolean>;
  dirty: ComputedRef<boolean>;
  serialize: () => string;
  /** Continues the route change that the guard blocked. */
  resume: (() => void) | undefined;
}

/** Take the snapshot when the form opens; drop the kept draft when it closes. */
function watchActive(state: GuardState, draftKey: string | undefined): void {
  watch(
    state.active,
    (isActive, wasActive) => {
      state.confirming.value = false;
      if (isActive) {
        state.snapshot.value = state.serialize();
      } else if (wasActive === true && draftKey !== undefined) {
        // Closed: saved or discarded. A draft only outlives an interrupted edit, not a finished one.
        removeDraft(draftKey);
      }
    },
    { flush: "post", immediate: true },
  );
}

/** Keep the typed values in storage while the form is dirty; forget them when it is clean again. */
function watchDraft(state: GuardState, draftKey: string, redact: GuardOptions["redact"]): void {
  const { dirty, serialize } = state;
  watch(
    dirty,
    (isDirty) => {
      if (!isDirty) removeDraft(draftKey);
    },
    { flush: "post" },
  );
  watch(
    () => (dirty.value ? serialize() : ""),
    (value) => {
      if (value === "") return;
      const data = JSON.parse(value) as unknown;
      writeDraft(draftKey, redact === undefined ? data : redact(data));
    },
    { flush: "post" },
  );
}

/** Ask before a tab close or a route change while the form is dirty. */
function watchLeave(state: GuardState, leave: GuardOptions["leave"]): void {
  function warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (state.dirty.value) {
      event.preventDefault();
    }
  }
  window.addEventListener("beforeunload", warnBeforeUnload);
  onBeforeUnmount(() => {
    window.removeEventListener("beforeunload", warnBeforeUnload);
  });
  resolveLeaveRegistrar(leave)?.((resumeLeave) => {
    if (!state.dirty.value) return true;
    state.resume = resumeLeave;
    state.confirming.value = true;
    return false;
  });
}

type GuardActions = Pick<UnsavedGuard, "update" | "requestClose" | "discard" | "keepEditing" | "rebase">;

function createActions(state: GuardState, close: () => void): GuardActions {
  const { active, confirming, dirty, snapshot, serialize } = state;
  function requestClose(): void {
    if (dirty.value) {
      confirming.value = true;
    } else {
      close();
    }
  }
  function update(value: boolean): void {
    if (value) {
      active.value = true;
    } else {
      requestClose();
    }
  }
  function discard(): void {
    confirming.value = false;
    close();
    const proceed = state.resume;
    state.resume = undefined;
    // The route change that was blocked goes on now that the form no longer counts as dirty.
    proceed?.();
  }
  function keepEditing(): void {
    confirming.value = false;
    state.resume = undefined;
  }
  function rebase(): void {
    if (active.value) {
      snapshot.value = serialize();
    }
  }
  return { update, requestClose, discard, keepEditing, rebase };
}

interface GuardSource {
  active: Ref<boolean>;
  model: () => unknown;
  close: () => void;
}

function createGuard({ active, model, close }: GuardSource, options: GuardOptions): UnsavedGuard {
  const snapshot = ref("");
  // `JSON.stringify` gives `undefined` for a value without a JSON form: that compares as ''.
  const serialize = (): string => (JSON.stringify(model()) as string | undefined) ?? "";
  const dirty = computed(() => active.value && serialize() !== snapshot.value);
  const state: GuardState = { active, snapshot, confirming: ref(false), dirty, serialize, resume: undefined };
  const { draftKey } = options;

  watchActive(state, draftKey);
  if (draftKey !== undefined) watchDraft(state, draftKey, options.redact);
  watchLeave(state, options.leave);

  return {
    dirty,
    confirming: state.confirming,
    ...createActions(state, close),
    restoreDraft: <T = unknown>() => (draftKey === undefined ? undefined : readDraft<T>(draftKey)),
    clearDraft: () => {
      if (draftKey !== undefined) removeDraft(draftKey);
    },
  };
}

/**
 * Ask before a dialog form with unsaved edits is closed.
 *
 * A snapshot of `model` is taken after the dialog opens (and after the dialog filled its fields);
 * `dirty` compares it with the current value. Closing a saved dialog (the parent sets `open` to
 * false itself) never asks. Also guards a tab close and a route change while dirty (vue-router, or the router that
 * `unsavedLeaveKey` provides; none when the app has no router). With `draftKey` the typed values are kept too.
 */
export function useUnsavedGuard(open: Ref<boolean>, model: () => unknown, options: GuardOptions = {}): UnsavedGuard {
  return createGuard(
    {
      active: open,
      model,
      close: () => {
        open.value = false;
      },
    },
    options,
  );
}

/**
 * The same guard for a form that is a page, not a dialog: dirty from the first edit, until `rebase()` (call it after a
 * successful save, or when the data arrived). A route change or a tab close while dirty asks first; bind
 * `DiscardDialog :guard` to ask in a dialog. "Discard" lets the blocked route change go on.
 */
export function useFormGuard(model: () => unknown, options: GuardOptions = {}): FormGuard {
  const active = ref(true);
  const guard = createGuard({ active, model, close: () => undefined }, options);
  const discard = (): void => {
    // Whatever is typed now no longer counts as unsaved, so the leaving route change is not blocked again.
    guard.rebase();
    guard.clearDraft();
    guard.discard();
  };
  return { ...guard, discard };
}
