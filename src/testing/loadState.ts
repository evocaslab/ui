// Test helpers for verifying loading states and stale data prevention (`@evocaslab/ui/testing`).

/** One in-flight request held by `gateRequests()`. */
export interface GatedRequest<T = unknown> {
  /** 1-based arrival order. */
  readonly index: number;
  /** Optional label passed to `request(label)`. */
  readonly label?: string | undefined;
  /** Promise returned to the code under test. */
  readonly promise: Promise<T>;
  /** Resolve this request with `value`. */
  readonly resolve: (value: T) => void;
  /** Reject this request with `reason`. */
  readonly reject: (reason?: unknown) => void;
  /** True once `resolve` or `reject` has been called. */
  readonly settled: boolean;
}

/** Controller returned by `gateRequests()`. */
export interface RequestGate<T = unknown> {
  /** Create a new held request promise. */
  request(label?: string): Promise<T>;
  /** Requests that have not yet settled, in arrival order. */
  readonly pending: readonly GatedRequest<T>[];
  /** Resolve the oldest pending request. Returns `true` if one was settled. */
  releaseNext(value: T): boolean;
  /** Resolve the newest pending request. Returns `true` if one was settled. */
  releaseLast(value: T): boolean;
  /** Resolve the pending request at `index` (0-based in `pending`). */
  releaseAt(index: number, value: T): boolean;
  /** Reject the pending request at `index` (0-based in `pending`). */
  rejectAt(index: number, reason?: unknown): boolean;
  /** Reject the newest pending request. */
  rejectLast(reason?: unknown): boolean;
  /** Release every still-pending request in reverse arrival order (last by turn), flushing microtasks after each. */
  releaseAllReversed(valueFor: (req: GatedRequest<T>) => T): Promise<void>;
  /** Reject every still-pending request (safe in `afterEach`). */
  reset(reason?: unknown): void;
}

/** One held request; `onSettle` runs once, when it is first resolved or rejected. */
function heldRequest<T>(index: number, label: string | undefined, onSettle: (entry: GatedRequest<T>) => void): GatedRequest<T> {
  let resolveFn!: (value: T) => void;
  let rejectFn!: (reason?: unknown) => void;
  let settled = false;
  const promise = new Promise<T>((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });

  const settle = (finish: () => void): void => {
    if (settled) return;
    settled = true;
    onSettle(entry);
    finish();
  };
  const entry: GatedRequest<T> = {
    index,
    label,
    promise,
    resolve: (value) => { settle(() => { resolveFn(value); }); },
    reject: (reason) => { settle(() => { rejectFn(reason); }); },
    get settled() {
      return settled;
    },
  };
  return entry;
}

/** Resolve or reject what sits at `index`; `false` when nothing does. */
function settleAt<T>(list: readonly GatedRequest<T>[], index: number, act: (entry: GatedRequest<T>) => void): boolean {
  const entry = list[index];
  if (entry === undefined) return false;
  act(entry);
  return true;
}

async function releaseReversed<T>(list: readonly GatedRequest<T>[], valueFor: (req: GatedRequest<T>) => T): Promise<void> {
  for (let last = list.at(-1); last !== undefined; last = list.at(-1)) {
    last.resolve(valueFor(last));
    await Promise.resolve();
  }
}

/**
 * Holds async requests so a test can release them last by turn (reverse order) to catch race conditions where an older
 * answer overwrites newer data.
 */
export function gateRequests<T = unknown>(): RequestGate<T> {
  const active: GatedRequest<T>[] = [];
  let counter = 0;
  const remove = (entry: GatedRequest<T>): void => {
    const at = active.indexOf(entry);
    if (at !== -1) active.splice(at, 1);
  };
  const releaseAt = (index: number, value: T): boolean => settleAt(active, index, (entry) => { entry.resolve(value); });
  const rejectAt = (index: number, reason?: unknown): boolean => settleAt(active, index, (entry) => { entry.reject(reason); });

  return {
    request(label) {
      counter += 1;
      const entry = heldRequest(counter, label, remove);
      active.push(entry);
      return entry.promise;
    },
    get pending() {
      return [...active];
    },
    releaseNext: (value) => releaseAt(0, value),
    releaseLast: (value) => releaseAt(active.length - 1, value),
    releaseAt,
    rejectAt,
    rejectLast: (reason) => rejectAt(active.length - 1, reason),
    releaseAllReversed: (valueFor) => releaseReversed(active, valueFor),
    reset(reason = new Error("Request gate reset")) {
      for (const entry of [...active]) entry.reject(reason);
    },
  };
}

/** Options for `staleTextFindings` and `expectNoStale`. */
export interface ExpectNoStaleOptions {
  /** Treat `aria-hidden="true"` and `hidden` elements as non-readable too. Default `true`. */
  ignoreHidden?: boolean;
}

/**
 * Returns one message per old value found in readable text outside an `inert` or `aria-busy="true"` element inside
 * `root`. Empty array means no unmarked stale data was found.
 */
export function staleTextFindings(root: Element, oldValues: readonly string[], options: ExpectNoStaleOptions = {}): string[] {
  const needles = oldValues.filter((value) => value.length > 0);
  if (needles.length === 0) return [];
  const ignoreHidden = options.ignoreHidden ?? true;
  const findings: string[] = [];

  const isMarked = (node: Node): boolean => {
    let el: Element | null = node.nodeType === 1 ? (node as Element) : node.parentElement;
    while (el !== null) {
      if (el.hasAttribute("inert") || el.getAttribute("aria-busy") === "true") return true;
      if (ignoreHidden && (el.getAttribute("aria-hidden") === "true" || el.hasAttribute("hidden"))) return true;
      if (el === root) break;
      el = el.parentElement;
    }
    return false;
  };

  const walker = root.ownerDocument.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  let node = walker.nextNode();
  while (node !== null) {
    const text = node.textContent ?? "";
    if (text.trim().length > 0 && !isMarked(node)) {
      for (const needle of needles) {
        if (text.includes(needle)) {
          findings.push(`Old value "${needle}" is readable outside an inert or aria-busy element (in "${text.trim()}").`);
        }
      }
    }
    node = walker.nextNode();
  }
  return findings;
}

/**
 * Throw when any text in `oldValues` can be read inside `root` outside an `inert` or `aria-busy="true"` element.
 * In a test: `expectNoStale(wrapper.element, ["Previous record"])`.
 */
export function expectNoStale(root: Element, oldValues: readonly string[], options: ExpectNoStaleOptions = {}): void {
  const findings = staleTextFindings(root, oldValues, options);
  if (findings.length > 0) throw new Error(`Stale data is readable without inert or aria-busy:\n${findings.join("\n")}`);
}
