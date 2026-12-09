import { inject, type InjectionKey } from "vue";
import { onBeforeRouteLeave, routerKey } from "vue-router";

/**
 * Asked when the page is about to change. Return true to let it go; return false to block it, and call `resume`
 * later (after the user chose "Discard") to try the same change again.
 */
export type LeaveHandler = (resume: () => void) => boolean;

/**
 * Connects a router to the guards: call `handler` from the router's "before leaving" hook. Runs inside `setup`, so a
 * router's own composable (`onBeforeRouteLeave`) works. `app.provide(unsavedLeaveKey, register)` plugs in any other router.
 */
export type LeaveRegistrar = (handler: LeaveHandler) => void;

export const unsavedLeaveKey: InjectionKey<LeaveRegistrar> = Symbol("uiUnsavedLeave");

/** The registrar for vue-router, or undefined when the app has no vue-router installed. */
function vueRouterRegistrar(): LeaveRegistrar | undefined {
  const router = inject(routerKey, null);
  if (router === null) return undefined;
  return (handler) => {
    onBeforeRouteLeave((to) => handler(() => void router.push(to)));
  };
}

/** The registrar a guard uses: the explicit one, else the app's provided one, else vue-router's. */
export function resolveLeaveRegistrar(explicit?: LeaveRegistrar | false): LeaveRegistrar | undefined {
  if (explicit === false) return undefined;
  return explicit ?? inject(unsavedLeaveKey, undefined) ?? vueRouterRegistrar();
}
