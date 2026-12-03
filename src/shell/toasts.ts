import { reactive } from "vue";

export type ToastKind = "info" | "success" | "warning" | "error";

export interface ToastInput {
  message: string;
  kind?: ToastKind;
  /** Auto-dismiss after this many ms; 0 keeps it until closed. Errors always stay. */
  durationMs?: number;
  /** Buttons before the close button ("Undo"); a click runs the action and closes the toast. */
  actions?: readonly ToastAction[];
}

/** A button on a toast: its label and what a click does. */
export interface ToastAction {
  label: string;
  run: () => void;
}

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  /** How many identical pushes this toast stands for. */
  count: number;
  /** Its buttons; empty for a plain toast. A toast with actions is never merged with a repeat. */
  actions: readonly ToastAction[];
}

/** One line of the history: what was shown, and when (epoch ms); a repeat of a toast on screen adds no line, only a count. */
export interface ToastRecord {
  kind: ToastKind;
  message: string;
  at: number;
  count: number;
}

export interface ToastOptions {
  /** Lines the history keeps. Default 50. */
  historyMax?: number;
  /** Most toasts on screen; the oldest (a non-error first) goes when a new one does not fit. Default 5. */
  max?: number;
  /** Default auto-dismiss time in ms. Default 5000. */
  durationMs?: number;
}

export interface Toasts {
  toasts: Toast[];
  /** Show a toast and return its id. An identical one (same kind and message) is counted instead of repeated. */
  push: (input: ToastInput) => number;
  dismiss: (id: number) => void;
  /** Close the toast, then run one of its actions (once: a second click finds the toast gone). */
  act: (id: number, action: ToastAction) => void;
  clear: () => void;
  /**
   * Confirm a destructive action that already happened, with an Undo button (`label`, default "Undo"; pass the
   * translated word). The toast stays 10 s by default (`durationMs`), long enough to notice and reach it; `undo` runs
   * once, on click, and the toast closes. Returns the toast id.
   */
  pushUndo: (message: string, undo: () => void, options?: { label?: string; durationMs?: number }) => number;
  /** The last `historyMax` toasts pushed (newest last), kept after they close so a missed one can be read again. */
  history: ToastRecord[];
  clearHistory: () => void;
  /** Hold the auto-dismiss clock (pointer or focus is on the toast). */
  pause: (id: number) => void;
  resume: (id: number) => void;
}

interface Clock {
  duration: number;
  remaining: number;
  started: number | undefined;
  timer: ReturnType<typeof setTimeout> | undefined;
}

/** The auto-dismiss timers, one per toast id: start, restart, pause, resume and drop; `expire` runs when one runs out. */
function createClocks(expire: (id: number) => void) {
  const clocks = new Map<number, Clock>();

  function arm(id: number): void {
    const clock = clocks.get(id);
    if (clock === undefined || clock.duration <= 0) return;
    if (clock.timer !== undefined) clearTimeout(clock.timer);
    clock.started = Date.now();
    clock.timer = setTimeout(() => expire(id), clock.remaining);
  }

  return {
    start(id: number, duration: number): void {
      clocks.set(id, { duration, remaining: duration, started: undefined, timer: undefined });
      arm(id);
    },
    /** A repeat of a toast on screen: the full time again. */
    restart(id: number): void {
      const clock = clocks.get(id);
      if (clock === undefined) return;
      clock.remaining = clock.duration;
      arm(id);
    },
    drop(id: number): void {
      const clock = clocks.get(id);
      if (clock?.timer !== undefined) clearTimeout(clock.timer);
      clocks.delete(id);
    },
    pause(id: number): void {
      const clock = clocks.get(id);
      if (clock?.timer === undefined || clock.started === undefined) return;
      clearTimeout(clock.timer);
      clock.timer = undefined;
      clock.remaining = Math.max(0, clock.remaining - (Date.now() - clock.started));
    },
    resume(id: number): void {
      const clock = clocks.get(id);
      if (clock !== undefined && clock.timer === undefined) arm(id);
    },
  };
}

/** A queue of toasts, independent of any component; `UiToastHost` shows it. `useToasts()` returns the shared one. */
export function createToasts(options: ToastOptions = {}): Toasts {
  const max = options.max ?? 5;
  const defaultDuration = options.durationMs ?? 5000;
  const historyMax = options.historyMax ?? 50;
  const toasts = reactive<Toast[]>([]);
  const history = reactive<ToastRecord[]>([]);
  const records = new Map<number, ToastRecord>();
  const clocks = createClocks((id) => dismiss(id));
  let nextId = 1;

  function dismiss(id: number): void {
    clocks.drop(id);
    const index = toasts.findIndex((toast) => toast.id === id);
    if (index !== -1) toasts.splice(index, 1);
  }

  function push(input: ToastInput): number {
    const kind = input.kind ?? "info";
    const actions = input.actions ?? [];
    const same =
      actions.length > 0
        ? undefined
        : toasts.find((toast) => toast.kind === kind && toast.message === input.message && toast.actions.length === 0);
    if (same !== undefined) {
      same.count += 1;
      const record = records.get(same.id);
      if (record !== undefined) record.count = same.count;
      clocks.restart(same.id);
      return same.id;
    }
    while (toasts.length >= max) {
      const oldest = toasts.find((toast) => toast.kind !== "error") ?? toasts[0];
      if (oldest === undefined) break;
      dismiss(oldest.id);
    }
    const id = nextId;
    nextId += 1;
    toasts.push({ id, kind, message: input.message, count: 1, actions: [...actions] });
    const record = reactive<ToastRecord>({ kind, message: input.message, at: Date.now(), count: 1 });
    records.set(id, record);
    history.push(record);
    while (history.length > historyMax) {
      const gone = history.shift();
      for (const [key, value] of records) if (value === gone) records.delete(key);
    }
    clocks.start(id, kind === "error" ? 0 : (input.durationMs ?? defaultDuration));
    return id;
  }

  function act(id: number, action: ToastAction): void {
    if (!toasts.some((toast) => toast.id === id)) return;
    dismiss(id);
    action.run();
  }

  function clear(): void {
    for (const toast of [...toasts]) dismiss(toast.id);
  }

  function pushUndo(message: string, undo: () => void, opts: { label?: string; durationMs?: number } = {}): number {
    return push({ message, durationMs: opts.durationMs ?? 10_000, actions: [{ label: opts.label ?? "Undo", run: undo }] });
  }

  function clearHistory(): void {
    history.splice(0);
    records.clear();
  }

  return { toasts, push, dismiss, act, clear, pushUndo, history, clearHistory, pause: clocks.pause, resume: clocks.resume };
}

const shared = createToasts();

/** The app-wide toast queue: `useToasts().push({ kind: "success", message: "Saved" })` from any component. */
export function useToasts(): Toasts {
  return shared;
}
