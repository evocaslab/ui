import { onScopeDispose, ref, watch, type Ref } from "vue";

/**
 * The width of an element's own box in CSS pixels (padding included), kept up to date with a `ResizeObserver`; `null`
 * until it is first measured. A layout reads this, not the window, so it also works inside a narrow pane on a wide
 * screen. A box of width 0 (hidden) keeps the last width. Without `ResizeObserver` the first measure stays.
 */
export function useRoom(target: Readonly<Ref<HTMLElement | null | undefined>>): Readonly<Ref<number | null>> {
  const width = ref<number | null>(null);
  let observer: ResizeObserver | undefined;
  watch(
    target,
    (element) => {
      observer?.disconnect();
      if (!element) return;
      const measure = (): void => {
        if (element.clientWidth > 0) width.value = element.clientWidth;
      };
      measure();
      if (typeof ResizeObserver === "undefined") return;
      observer = new ResizeObserver(measure);
      observer.observe(element);
    },
    { immediate: true, flush: "post" },
  );
  onScopeDispose(() => observer?.disconnect());
  return width;
}
