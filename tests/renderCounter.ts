// Counts for tests/renderCounts.test.ts: Vue component updates, DOM changes and reads of row data. Never wall time.
import { flushPromises } from "@vue/test-utils";

export interface Counts {
  /** `updated` hooks: components that rendered again. */
  updates: number;
  /** MutationObserver records under the observed node. */
  dom: number;
  /** Reads of an own field of a row made by `rows`. */
  reads: number;
}

export function createCounter() {
  const counts: Counts = { updates: 0, dom: 0, reads: 0 };
  let observer: MutationObserver | undefined;

  return {
    /** Pass it in `global.mixins` of the mount. */
    mixin: {
      updated(): void {
        counts.updates += 1;
      },
    },
    /** The same rows, each read of a field counted. */
    rows<R extends object>(rows: readonly R[]): R[] {
      return rows.map(
        (row) =>
          new Proxy(row, {
            get(target, key, receiver): unknown {
              if (Object.hasOwn(target, key)) counts.reads += 1;
              return Reflect.get(target, key, receiver) as unknown;
            },
          }),
      );
    },
    /** Watch the DOM under `node` from now on. */
    observe(node: Node): void {
      observer = new MutationObserver((records) => {
        counts.dom += records.length;
      });
      observer.observe(node, { subtree: true, childList: true, attributes: true, characterData: true });
    },
    /** What `action` costs, its queued renders included. */
    async measure(action: () => unknown): Promise<Counts> {
      await flushPromises();
      observer?.takeRecords();
      Object.assign(counts, { updates: 0, dom: 0, reads: 0 });
      await action();
      await flushPromises();
      counts.dom += observer?.takeRecords().length ?? 0;
      return { ...counts };
    },
  };
}

/** One line per measured path, for the CI log. */
export function report(path: string, numbers: object): void {
  const list = Object.entries(numbers)
    .map(([name, value]) => `${name}=${String(value)}`)
    .join(" ");
  console.log(`render-counts | ${path} | ${list}`);
}
