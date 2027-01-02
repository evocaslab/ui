// What must not compile in a record definition. `vue-tsc` checks this file with the rest of `tests`: an error that stops
// being one leaves its comment unused, which fails the gate. Nothing here runs.
import { defineRecord, serverList, UiRecordFacts, type ListRecord } from "../src";

interface Row {
  id: string;
  name: string;
  state: string;
  due: string;
  size: number;
}

const states = [{ value: "open", label: "Open" }];
const base = { id: "test.types", rowId: (row: Row) => row.id } as const;
const save = (): Promise<void> => Promise.resolve();

const record = defineRecord({
  ...base,
  title: "name",
  fields: {
    name: { label: "Name", sort: true, edit: { kind: "text", save } },
    state: { label: "State", options: states, filter: "multi", tone: (row) => (row.state === "open" ? "ok" : undefined), edit: { kind: "enum", save } },
    due: { label: "Due", kind: "date", filter: { kind: "date-range" } },
    large: { label: "Large", value: (row) => row.size > 2 },
  },
  sorts: [{ key: "newest", label: "Newest first" }],
  defaultSort: { key: "newest", direction: "asc" },
  groupBy: ["state"],
  quickFilters: [{ key: "open", label: "Open", filters: { state: ["open"] } }],
});

/** The keys are exactly these: wider or narrower would not fit one of the two directions. */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
type KeysOf<T> = T extends ListRecord<Row, infer K, infer FK, infer SK> ? { fields: K; filters: FK; sorts: SK } : never;
export const keys: Same<KeysOf<typeof record>, { fields: "name" | "state" | "due" | "large"; filters: "state" | "due"; sorts: "name" | "newest" }> = true;

const fields = { name: { label: "Name" }, state: { label: "State", options: states, filter: "select" } } as const;

/** The same fields without a mistake, so the cases below fail for the one they name. */
export const accepted = () => defineRecord({ ...base, title: "name", fields });

type FactsProps = Parameters<typeof UiRecordFacts<Row, "name" | "state" | "due" | "large">>[0];
export const facts: FactsProps["fields"] = ["due", "name"];
// @ts-expect-error reason:the facts name a field the record does not have
export const wrongFacts: FactsProps["fields"] = ["nope"];

export const refused = [
  // @ts-expect-error reason:the title is no field
  () => defineRecord({ ...base, title: "nope", fields }),
  // @ts-expect-error reason:the row has no such key, and the field gives no value
  () => defineRecord({ ...base, title: "name", fields: { name: { label: "Name" }, nope: { label: "Nope" } } }),
  // @ts-expect-error reason:a misspelt option of a field
  () => defineRecord({ ...base, title: "name", fields: { name: { label: "Name", sortable: true } } }),
  // @ts-expect-error reason:an unknown filter key
  () => defineRecord({ ...base, title: "name", fields, quickFilters: [{ key: "a", label: "A", filters: { nope: ["a"] } }] }),
  // @ts-expect-error reason:a field without a filter
  () => defineRecord({ ...base, title: "name", fields, defaultQuery: { filters: { name: ["a"] } } }),
  // @ts-expect-error reason:a field without a sort
  () => defineRecord({ ...base, title: "name", fields, defaultSort: { key: "name", direction: "asc" } }),
  // The same beside a function with an untyped parameter: TypeScript then works the fields out in two steps.
  // @ts-expect-error reason:a field without a filter, and no other field has one
  () => defineRecord({ ...base, title: "name", fields: { name: { label: "Name", tone: (row) => (row.name === "" ? "error" : undefined) } }, defaultQuery: { filters: { name: ["a"] } } }),
  // @ts-expect-error reason:the row has no such key
  () => defineRecord({ ...base, title: "name", fields: { name: { label: "Name", text: (row) => row.name }, nope: { label: "Nope" } } }),
  // @ts-expect-error reason:an unknown field to group by
  () => defineRecord({ ...base, title: "name", fields, groupBy: ["nope"] }),
  () =>
    serverList(record, {
      // @ts-expect-error reason:the request has no such filter
      fetch: ({ filters }) => Promise.resolve({ rows: [], total: filters.name?.length ?? 0 }),
    }),
  // @ts-expect-error reason:a cursor source answers with `next`, not with a total
  () => serverList(record, { paging: "cursor", fetch: () => Promise.resolve({ rows: [], total: 0 }) }),
];
