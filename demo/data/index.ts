// The demo's one data boundary: every example that shows records reads `demoData`. A dev switch in the URL swaps it
// whole, before the hash (`/?data=worst#/list-table`), so moving between pages and a reload keep it:
//   worst  the worst-case fixture (docs/worst-case-data.md)
//   empty  every list empty (count 0)
//   one    one record per list (count 1)
// The public docs site is built with the switch off (`__DEMO_DATA_SWITCH__`, demo/vite.config.ts), so its bundle
// leaves the fixture out; the published package never holds `demo/` (package.json `files`).
import { sample } from "./sample";
import type { DemoData } from "./types";
import { worst } from "./worst";

export type { DemoAccount, DemoData, DemoOrder, DemoPerson, DemoPlace, DemoStat, DemoTask, DemoTicket } from "./types";

export type DataMode = "sample" | "worst" | "empty" | "one";

/** The mode a URL query asks for (`?data=worst`); anything else is the ordinary sample. */
export function dataMode(search: string): DataMode {
  const asked = new URLSearchParams(search).get("data");
  return asked === "worst" || asked === "empty" || asked === "one" ? asked : "sample";
}

/** The data set for a mode. */
export function dataFor(mode: DataMode): DemoData {
  if (mode === "worst") return worst;
  if (mode === "empty") return { ...sample, tickets: [], tasks: [], places: [], people: [], orders: [], stats: [], account: { name: sample.account.name } };
  if (mode === "one") {
    return {
      ...sample,
      tickets: sample.tickets.slice(0, 1),
      tasks: sample.tasks.slice(0, 1),
      places: sample.places.slice(0, 1),
      people: sample.people.slice(0, 1),
      orders: sample.orders.slice(0, 1),
      stats: sample.stats.slice(0, 1),
    };
  }
  return sample;
}

export const demoData: DemoData = __DEMO_DATA_SWITCH__ && typeof window !== "undefined" ? dataFor(dataMode(window.location.search)) : sample;
