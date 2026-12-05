import { computed, onBeforeUnmount, onMounted, ref, type ComputedRef } from "vue";

/** The three width bands of the shell: a phone (drawer), a tablet (icon rail) and a desktop (the user's menu mode). */
export type ShellBand = "phone" | "tablet" | "desktop";

/** Where the bands start, in px: the tablet from `tablet`, the desktop from `desktop`. */
export interface ShellBands {
  tablet?: number;
  desktop?: number;
}

export interface BandEdges {
  tablet: number;
  desktop: number;
}

export const DEFAULT_BANDS: BandEdges = { tablet: 600, desktop: 1024 };

/**
 * The two edges: `desktop` wins, then the older `breakpoint` (the alias), then 1024. A `tablet` edge at or above the
 * desktop edge leaves no tablet band (the phone layout runs up to the desktop).
 */
export function resolveEdges(bands: ShellBands | undefined, breakpoint?: number): BandEdges {
  const desktop = bands?.desktop ?? breakpoint ?? DEFAULT_BANDS.desktop;
  return { tablet: Math.min(bands?.tablet ?? DEFAULT_BANDS.tablet, desktop), desktop };
}

/** The band of a window `width` px wide: an edge belongs to the wider band (599 phone, 600 tablet, 1023 tablet, 1024 desktop). */
export function resolveBand(width: number, edges: BandEdges): ShellBand {
  if (width < edges.tablet) return "phone";
  return width < edges.desktop ? "tablet" : "desktop";
}

function media(edge: number): MediaQueryList | null {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(`(max-width: ${edge - 0.02}px)`) : null;
}

/**
 * The current band, from two media queries (the one place the width is read; the edges are read once, at setup). The
 * first value is right on the client at once; on the server it is `desktop`.
 */
export function useBand(edges: BandEdges): ComputedRef<ShellBand> {
  const belowTablet = media(edges.tablet);
  const belowDesktop = media(edges.desktop);
  const phone = ref(belowTablet?.matches ?? false);
  const below = ref(belowDesktop?.matches ?? false);
  const onPhone = (event: MediaQueryListEvent): void => void (phone.value = event.matches);
  const onBelow = (event: MediaQueryListEvent): void => void (below.value = event.matches);
  onMounted(() => {
    belowTablet?.addEventListener("change", onPhone);
    belowDesktop?.addEventListener("change", onBelow);
  });
  onBeforeUnmount(() => {
    belowTablet?.removeEventListener("change", onPhone);
    belowDesktop?.removeEventListener("change", onBelow);
  });
  return computed(() => (phone.value ? "phone" : below.value ? "tablet" : "desktop"));
}
