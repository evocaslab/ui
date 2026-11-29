// The demo's ordinary data: what the examples showed before the `?data=` switch, value for value (the visual
// baselines depend on it).
import type { DemoData, DemoTicket, DemoTask } from "./types";

const TICKET_STATUSES = ["open", "waiting", "closed"] as const;
const TEAMS = ["Billing", "Platform", "Mobile", "Support"];
const tickets: DemoTicket[] = Array.from({ length: 1000 }, (_, index) => ({
  id: `T-${String(index + 1).padStart(4, "0")}`,
  title: `Ticket ${String(index + 1)}: ${index % 3 === 0 ? "export fails for a large report with many filters" : "login page slow"}`,
  owner: `Person ${String((index % 23) + 1)}`,
  status: TICKET_STATUSES[index % 3] ?? "open",
  team: TEAMS[index % 4] ?? "Support",
  opened: `2026-${String((index % 12) + 1).padStart(2, "0")}-${String((index % 28) + 1).padStart(2, "0")}`,
}));

const TASK_STATUSES = ["open", "doing", "done"] as const;
const tasks: DemoTask[] = Array.from({ length: 23 }, (_, index) => ({
  id: String(index + 1),
  title: `Task ${String(index + 1)}`,
  status: TASK_STATUSES[index % 3] ?? "open",
}));

const ORDER_CITIES = ["Kyiv", "Lviv", "Odesa"];
const ORDER_STATUSES = ["new", "packed", "sent"] as const;

export const sample: DemoData = {
  tickets,
  tasks,
  places: [
    { id: "kyiv", name: "Kyiv", country: "Ukraine" },
    { id: "lviv", name: "Lviv", country: "Ukraine" },
    { id: "krakow", name: "Kraków", country: "Poland" },
    { id: "vienna", name: "Vienna", country: "Austria" },
  ],
  people: [
    { id: "1", name: "Alex Kim", role: "Admin", age: 41 },
    { id: "2", name: "Sam Lee", role: "Editor", age: 29 },
    { id: "3", name: "Robin Ode", role: "Editor", age: 35 },
  ],
  orders: Array.from({ length: 12 }, (_, index) => ({
    id: `O-${String(index + 1).padStart(3, "0")}`,
    customer: `Customer ${String(index + 1)}`,
    city: ORDER_CITIES[index % 3] ?? "Kyiv",
    status: ORDER_STATUSES[index % 3] ?? "new",
    paid: index % 2 === 0,
    total: 100 + index * 15,
  })),
  stats: [
    { key: "failed", label: "Failed", count: 3 },
    { key: "waiting", label: "Waiting", count: 7 },
    { key: "done", label: "Done", count: 120 },
  ],
  account: { name: "Alex Example", email: "alex@example.com" },
};
