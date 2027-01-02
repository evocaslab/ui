/** Invented orders and their list definition, shared by the whole list page (demo/full/List.vue) and its dashboard widgets. */
import { defineList } from "@evocaslab/ui";

export interface Order {
  id: string;
  title: string;
  customer: string;
  status: string;
}

const goods = ["Garden chairs", "Desk lamps", "Tea crates", "Bike racks", "Wall shelves", "Rain barrels"];
const customers = ["Alex Example", "Sam Sample", "Kim Placeholder", "Robin Test"];
const statuses = ["new", "packing", "sent"];

export const orders: readonly Order[] = Array.from({ length: 24 }, (_, at) => ({
  id: String(1001 + at),
  title: `${goods[at % goods.length] ?? ""}, order ${String(1001 + at)}`,
  customer: customers[at % customers.length] ?? "",
  status: statuses[at % statuses.length] ?? "",
}));

export const orderList = defineList<Order>({
  id: "demo.full.list",
  rowId: (order) => order.id,
  pageSize: 8,
  columns: [
    { key: "title", label: "Order", sortable: true, pinned: true },
    { key: "customer", label: "Customer", sortable: true },
    { key: "status", label: "Status", sortable: true },
  ],
  filters: [{ key: "status", label: "Status", kind: "multi", options: statuses.map((value) => ({ value, label: value })) }],
});
