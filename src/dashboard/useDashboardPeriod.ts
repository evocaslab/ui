// The state of the period bar: what differs from the open dashboard, kept in the address (`?d=<name>&d.period=…&d.cmp=…`).
import { computed, inject, reactive, watch, type ComputedRef } from "vue";
import { routerKey, type LocationQuery } from "vue-router";

import { todayIn } from "../lists/relativeDates";
import { useUrlState } from "../lists/useUrlState";

import { isPeriodToken, readControls, resolvePeriod, type DashboardCompare, type DashboardControls, type DashboardControlsDefinition, type DashboardPeriod } from "./period";
import type { Dashboard } from "./useDashboard";

interface Address {
  /** `useUrlState` asks for it; a dashboard has no pages. */
  page: number;
  /** The `d` key: null is absent (the default dashboard), "" the app's own. */
  d: string | null;
  /** "" means the open dashboard's value. */
  period: string;
  cmp: DashboardCompare | "";
}

function fromQuery(query: LocationQuery): Address {
  const { d, "d.period": period, "d.cmp": cmp } = query;
  return {
    page: 1,
    d: typeof d === "string" ? d : null,
    period: isPeriodToken(period) ? period : "",
    cmp: cmp === "prev" || cmp === "none" ? cmp : "",
  };
}

function toQuery({ d, period, cmp }: Address): Record<string, string> {
  return { ...(d === null ? {} : { d }), ...(period === "" ? {} : { "d.period": period }), ...(cmp === "" ? {} : { "d.cmp": cmp }) };
}

/** In the URL query when the app has vue-router (other keys, a list's filters, stay), else plain state. */
function useAddress(): Address {
  if (inject(routerKey, null) === null) return reactive(fromQuery({}));
  return useUrlState<Address>(fromQuery, toQuery, { resetKeys: [], owns: (key) => key === "d" || key.startsWith("d.") });
}

/** Keeps `d` and the open dashboard the same, both ways; returns a name in the address that no dashboard has. */
function useOpenName(address: Address, dashboard: Dashboard): ComputedRef<string | null> {
  const { active, defaultName, ready } = dashboard;
  const exists = (name: string): boolean => dashboard.saved.value.some((entry) => entry.name === name);
  const unknown = computed(() => (ready.value && address.d !== null && address.d !== "" && !exists(address.d) ? address.d : null));
  const addressName = (): string | null => (active.value === defaultName.value ? null : (active.value ?? ""));
  // The dashboard the period and comparison in the address belong to; undefined until the store has read.
  let shown: string | null | undefined;
  const follow = (): void => {
    if (!ready.value) return;
    const asked = address.d;
    let target = defaultName.value;
    if (asked === "") target = null;
    else if (asked !== null && exists(asked)) target = asked;
    shown = target;
    if (target !== active.value) dashboard.open(target);
  };
  watch([() => address.d, ready], follow, { immediate: true });
  // Opened, saved or removed on the page: the address follows, and another dashboard starts with its own values.
  watch([active, defaultName], () => {
    if (shown === undefined) return;
    if (active.value !== shown) {
      shown = active.value;
      address.period = "";
      address.cmp = "";
      address.d = addressName();
    } else if (unknown.value === null) address.d = addressName();
  });
  return unknown;
}

export interface DashboardPeriodState {
  period: ComputedRef<DashboardPeriod | undefined>;
  presets: readonly string[] | undefined;
  unknown: ComputedRef<string | null>;
  setPeriod: (token: string) => void;
  setCompare: (on: boolean) => void;
}

/** One period and comparison for a dashboard whose definition has `controls`. Call in `setup`. */
export function useDashboardPeriod(definition: DashboardControlsDefinition, dashboard: Dashboard | undefined): DashboardPeriodState {
  const address = useAddress();
  const unknown = dashboard === undefined ? computed(() => null) : useOpenName(address, dashboard);
  const own: DashboardControls = { period: definition.period, compare: definition.compare ?? "none" };
  const base = computed<DashboardControls>(() => ({ ...own, ...readControls(dashboard?.storedControls.value) }));
  const controls = computed<DashboardControls>(() => ({
    period: address.period === "" ? base.value.period : address.period,
    compare: address.cmp === "" ? base.value.compare : address.cmp,
  }));
  // The next save stores what is on screen; once saved, it is no longer a difference.
  if (dashboard !== undefined) {
    watch(controls, (value) => (dashboard.controls.value = value), { immediate: true });
    watch(base, (value) => {
      if (!dashboard.ready.value) return;
      if (address.period === value.period) address.period = "";
      if (address.cmp === value.compare) address.cmp = "";
    });
  }
  return {
    period: computed(() => resolvePeriod(controls.value, { today: todayIn(definition.timeZone), weekStart: definition.weekStart ?? 1 })),
    presets: definition.presets,
    unknown,
    setPeriod(token) {
      address.period = token === base.value.period ? "" : token;
    },
    setCompare(on) {
      const next = on ? "prev" : "none";
      address.cmp = next === base.value.compare ? "" : next;
    },
  };
}
