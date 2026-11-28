import { onBeforeUnmount, onMounted, ref, type Ref } from "vue";

/**
 * True while the window is narrower than `breakpoint` px (a media query, the one place the width is read). The first
 * value is correct on the client at once; on the server it is false (the wide layout). Used by `UiAppShell`.
 */
export function useNarrow(breakpoint: number): Ref<boolean> {
  const query = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(`(max-width: ${breakpoint - 0.02}px)`) : null;
  const narrow = ref(query?.matches ?? false);
  const update = (event: MediaQueryListEvent): void => {
    narrow.value = event.matches;
  };
  onMounted(() => query?.addEventListener("change", update));
  onBeforeUnmount(() => query?.removeEventListener("change", update));
  return narrow;
}
