import { onBeforeUnmount, onMounted, ref, type Ref } from "vue";

const QUERY = "(prefers-color-scheme: dark)";

/** `data-theme` (set by `useTheme`) decides; without it, a page that declares a dark colour scheme follows the system. */
function pageIsDark(element: Element | null): boolean {
  const theme = document.documentElement.dataset.theme;
  if (theme === "dark" || theme === "light") return theme === "dark";
  if (element === null || !getComputedStyle(element).colorScheme.includes("dark")) return false;
  return getComputedStyle(element).colorScheme === "dark" || globalThis.matchMedia?.(QUERY).matches === true;
}

/** Whether the page around `element` is dark, kept up to date. */
export function useDarkPage(element: Readonly<Ref<Element | null>>): Readonly<Ref<boolean>> {
  const dark = ref(false);
  const update = (): void => {
    dark.value = pageIsDark(element.value);
  };
  let attributes: MutationObserver | undefined;
  let system: MediaQueryList | undefined;

  onMounted(() => {
    update();
    attributes = new MutationObserver(update);
    attributes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
    system = globalThis.matchMedia?.(QUERY);
    system?.addEventListener("change", update);
  });
  onBeforeUnmount(() => {
    attributes?.disconnect();
    system?.removeEventListener("change", update);
  });
  return dark;
}
