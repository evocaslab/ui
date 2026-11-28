import { getCurrentScope, onScopeDispose, ref, type Ref } from "vue";

/** Tracks `navigator.onLine` through the `online` and `offline` events; the listeners go with the scope. */
export function useOnline(): Ref<boolean> {
  const online = ref(typeof navigator === "undefined" ? true : navigator.onLine);
  const up = (): void => void (online.value = true);
  const down = (): void => void (online.value = false);
  window.addEventListener("online", up);
  window.addEventListener("offline", down);
  if (getCurrentScope() !== undefined) {
    onScopeDispose(() => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    });
  }
  return online;
}
