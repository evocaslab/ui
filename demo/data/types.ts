// The shapes of the demo's shared data: the ordinary sample (`sample.ts`) and the worst case (`worst.ts`) both fill
// them, so an example reads one `DemoData` and the `?data=` switch swaps it whole (docs/worst-case-data.md).

export interface DemoTicket {
  id: string;
  title: string;
  /** Empty for an unassigned ticket. */
  owner: string;
  status: "open" | "waiting" | "closed";
  team: string;
  /** ISO day. */
  opened: string;
}

export interface DemoTask {
  id: string;
  title: string;
  status: "open" | "doing" | "done";
}

export interface DemoPlace {
  id: string;
  name: string;
  country: string;
}

export interface DemoPerson {
  id: string;
  name: string;
  role: string;
  age: number;
}

export interface DemoOrder {
  id: string;
  customer: string;
  city: string;
  status: "new" | "packed" | "sent";
  paid: boolean;
  total: number;
}

export interface DemoStat {
  key: string;
  label: string;
  count: number;
}

export interface DemoAccount {
  name: string;
  email?: string;
  /** An image that may fail to load (the worst case points at a missing file). */
  avatarUrl?: string;
}

export interface DemoData {
  tickets: readonly DemoTicket[];
  tasks: readonly DemoTask[];
  places: readonly DemoPlace[];
  people: readonly DemoPerson[];
  orders: readonly DemoOrder[];
  stats: readonly DemoStat[];
  account: DemoAccount;
}
