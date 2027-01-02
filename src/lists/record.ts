/**
 * A thing described once (`defineRecord`): its fields carry their label, look, filter, sort and edit. The result is a
 * `ListDefinition` (so `useList`, `useClientList`, `serverList` and `useListWidget` take it as it is) that also keeps
 * the fields for `UiRecordFacts`. The list engine knows nothing of it.
 */
import type { StatusTone } from "../activity/statusBar";
import { formatDate } from "../forms/timeFormat";
import { filterOptions } from "./filterOptions";
import type { BooleanCellEdit, CellEdit, ColumnPin, EnumCellEdit, FilterOptions, ListColumn, ListDefinition, ListFilter, ListNamedSort, QuickFilter, SortDirection, TextCellEdit } from "./listDefinition";

/** A field's own value, before it is made text; a list of texts is several values (tags). */
export type RecordValue = string | number | boolean | Date | null | undefined | readonly string[];

/** A filter of a field: its kind, or the filter's options too. The key and label are the field's, and so are `options` unless given here. */
export type RecordFilter = ListFilter["kind"] | Omit<ListFilter, "key" | "label">;

/** `CellEdit`, where a choice takes the field's `options` unless it names its own. */
export type RecordEdit<R> = TextCellEdit<R> | BooleanCellEdit<R> | (Omit<EnumCellEdit<R>, "options"> & Partial<Pick<EnumCellEdit<R>, "options">>);

export interface RecordField<R> {
  /** A function is read again on a language switch. */
  label: string | (() => string);
  /** A short description: an info button by the column's header. */
  help?: string;
  /**
   * How the value reads: `text` (default), `date` (the day in the locale's medium form, aligned at the end), `count` (a
   * number with the locale's separators, aligned at the end) or `tags` (several texts: chips in the facts).
   */
  kind?: "text" | "date" | "count" | "tags";
  /** The value when it is not `row[key]`. Sorting and filtering compare this, not the text. */
  value?: (row: R) => RecordValue;
  /** The text shown, when `kind` and `options` do not give it (an amount with its unit). */
  text?: (row: R) => string;
  /**
   * The possible values with their labels: shown instead of the value, and the choices of a filter and of an edit. The
   * labels of a loader show once the filter has loaded them (until then the value), so give `text` too when the row
   * has the name.
   */
  options?: FilterOptions;
  /** A status colour for the text in `UiRecordFacts`; the text itself must say the same. Absent for none. */
  tone?: (row: R) => StatusTone | undefined;
  /** The user can sort by this field. */
  sort?: boolean;
  /** The user can filter by this field. `select` and `multi` need `options`, here or on the field. */
  filter?: RecordFilter;
  /** Edited in place, in the list's table and in `UiRecordFacts`. */
  edit?: RecordEdit<R>;
  /** `ListColumn.align`, when the kind's own is not right. */
  align?: "start" | "end";
  /** `false`: the column starts hidden in the list. */
  visible?: boolean;
  /** `ListColumn.stick`. */
  stick?: ColumnPin;
  /** `ListColumn.fromWidth`. */
  fromWidth?: number;
}

type Keys<F> = keyof F & string;
/** The keys of the fields with a `filter`. */
type FilterKeys<F> = { [K in Keys<F>]: F[K] extends { filter: RecordFilter } ? K : never }[Keys<F>];
/** The keys of the fields with `sort: true`. */
type SortKeys<F> = { [K in Keys<F>]: F[K] extends { sort: true } ? K : never }[Keys<F>];

/** The fields with a misspelt option, and those that are no key of the row and give neither `value` nor `text`. */
type WrongKeys<R, F> = {
  [K in Keys<F>]: [Exclude<keyof F[K], keyof RecordField<R>>] extends [never] ? (K extends keyof R ? never : F[K] extends { value: unknown } | { text: unknown } ? never : K) : K;
}[Keys<F>];
/**
 * The keys a title can have, or the sentence that says which field is wrong. It is checked here and not on `fields`: a
 * type of `fields` that reads `F` fixes `F` at the first function in them, before the other fields are known.
 */
type TitleOf<R, F> = [WrongKeys<R, F>] extends [never] ? Keys<F> : `the field ${WrongKeys<R, F>} has an unknown option, or is no key of the row and needs a value or text`;

type TypedParts = "columns" | "filters" | "searchIn" | "sorts" | "defaultSort" | "quickFilters" | "defaultQuery" | "widget" | "groupBy" | "defaultGroup" | "boardBy";
type FilterValues<FK extends string> = Partial<Record<FK, string[]>>;

/** What `defineRecord` takes beside the fields: every other option of `ListDefinition`, its keys checked. */
export interface RecordDefinition<R, K extends string, FK extends string, SK extends string, N extends string> extends Omit<ListDefinition<R>, TypedParts> {
  /** The field that names the record: the list's first column, and the name of an edit in the facts. */
  title: K;
  searchIn?: readonly K[];
  sorts?: readonly (ListNamedSort & { key: N })[];
  defaultSort?: { key: SK | NoInfer<N>; direction: SortDirection };
  quickFilters?: readonly (Omit<QuickFilter, "filters" | "exclude"> & { filters?: FilterValues<FK>; exclude?: FilterValues<FK> })[];
  defaultQuery?: { q?: string; filters?: FilterValues<FK>; exclude?: FilterValues<FK> };
  widget?: { columns: readonly K[] };
  groupBy?: readonly K[];
  defaultGroup?: K;
  boardBy?: K;
  /** The language of dates and numbers ("uk"); a function is read again on each draw. Default: the browser's. */
  locale?: string | (() => string | undefined);
}

/** The same with plain keys, for the code that reads it. */
interface AnyDefinition<R> extends Omit<ListDefinition<R>, "columns" | "filters" | "searchIn"> {
  title: string;
  fields: Readonly<Record<string, RecordField<R>>>;
  searchIn?: readonly string[];
  locale?: string | (() => string | undefined);
}

/** A described record: a list definition whose keys are known. `K` its fields, `FK` those with a filter, `SK` its sorts. */
export interface ListRecord<R, K extends string = string, FK extends string = string, SK extends string = string> extends ListDefinition<R> {
  title: K;
  fields: Readonly<Record<K, RecordField<R>>>;
  filters: readonly (ListFilter & { key: FK })[];
  /** The fields with `sort` and the named orders: every key a request can be sorted by. */
  sortKeys: readonly SK[];
}

function valueOf<R>(field: RecordField<R>, row: R, key: string): RecordValue {
  if (field.value !== undefined) return field.value(row);
  return Reflect.get(Object(row), key) as RecordValue; // reason: a field without `value` is a key of the row (`WrongKeys`)
}

const isList = (value: RecordValue): value is readonly string[] => Array.isArray(value);

/** The value as the texts a filter compares: none for an empty value, several for tags. */
function rawTexts(value: RecordValue): string[] {
  if (value === undefined || value === null || value === "") return [];
  if (isList(value)) return [...value];
  return [value instanceof Date ? value.toISOString() : String(value)];
}

/** One text per value: the day, the number, the option's label, else the value itself. */
function shownTexts<R>(field: RecordField<R>, value: RecordValue, locale: string | undefined): string[] {
  if (field.kind === "date" && (typeof value === "string" || value instanceof Date)) {
    return [formatDate(value, locale === undefined ? {} : { locale })].filter((text) => text !== "");
  }
  if (field.kind === "count" && typeof value === "number") return [value.toLocaleString(locale)];
  const options = filterOptions(field) ?? [];
  return rawTexts(value).map((text) => options.find((option) => option.value === text)?.label ?? text);
}

function editOf<R>(field: RecordField<R>, key: string, id: string): CellEdit<R> | undefined {
  const { edit } = field;
  if (edit === undefined) return undefined;
  if (edit.kind === "boolean") return { ...edit, value: edit.value ?? ((row) => valueOf(field, row, key) === true) };
  const value = edit.value ?? ((row: R) => rawTexts(valueOf(field, row, key)).join(", "));
  if (edit.kind === "text") return { ...edit, value };
  const options = edit.options ?? field.options;
  if (options === undefined || typeof options === "function") throw new Error(`defineRecord ${id}: the edit of "${key}" needs a list of options`);
  return { ...edit, options, value };
}

interface ColumnInput<R> {
  id: string;
  title: string;
  field: RecordField<R>;
  locale: () => string | undefined;
}

function columnOf<R>(key: string, { id, title, field, locale }: ColumnInput<R>): ListColumn<R> {
  const { label } = field;
  const raw = (row: R): RecordValue => valueOf(field, row, key);
  const edit = editOf(field, key, id);
  const align = field.align ?? (field.kind === "date" || field.kind === "count" ? "end" : undefined);
  return {
    key,
    ...(typeof label === "function" ? { label: key, labelText: label } : { label }),
    value: field.text ?? ((row) => shownTexts(field, raw(row), locale()).join(", ")),
    sortValue(row) {
      const value = raw(row);
      return typeof value === "number" ? value : rawTexts(value).join(", ");
    },
    filterValue: (row) => rawTexts(raw(row)),
    sortable: field.sort === true,
    pinned: key === title,
    ...(align === undefined ? {} : { align }),
    ...(edit === undefined ? {} : { edit }),
    ...(field.help === undefined ? {} : { help: field.help }),
    ...(field.visible === undefined ? {} : { visible: field.visible }),
    ...(field.stick === undefined ? {} : { stick: field.stick }),
    ...(field.fromWidth === undefined ? {} : { fromWidth: field.fromWidth }),
  };
}

/** `label` as a getter, so a label function is read again on a language switch. */
function labelled<T extends object>(rest: T, label: string | (() => string)): T & { label: string } {
  return Object.defineProperty({ ...rest, label: "" }, "label", { enumerable: true, get: () => (typeof label === "function" ? label() : label) });
}

function filterOf<R>(key: string, field: RecordField<R>, id: string): ListFilter[] {
  if (field.filter === undefined) return [];
  const own = typeof field.filter === "string" ? { kind: field.filter } : field.filter;
  if (own.kind !== "select" && own.kind !== "multi") return [labelled({ ...own, key }, field.label)];
  const options = own.options ?? field.options;
  if (options === undefined) throw new Error(`defineRecord ${id}: the ${own.kind} filter of "${key}" needs options`);
  return [labelled({ ...own, key, options }, field.label)];
}

/**
 * Describe a record once; the list, its filters, a dashboard widget and the facts of its detail page read the same
 * fields. Name the row type in `rowId`: `defineRecord({ id: "shop.orders", rowId: (row: Order) => row.id, title: "name",
 * fields: { name: { label: "Order", sort: true }, due: { label: "Due", kind: "date", filter: "date-range" } } })`. A key
 * that is not in `fields` (in `title`, `groupBy`, a quick filter, the facts) does not compile, and neither does a
 * filter key whose field has no `filter`.
 */
export function defineRecord<R, const F extends Readonly<Record<string, RecordField<R>>>, N extends string = never>(
  definition: RecordDefinition<R, NoInfer<Keys<F>>, NoInfer<FilterKeys<F>>, NoInfer<SortKeys<F>>, N> & { fields: F; title: NoInfer<TitleOf<R, F>> },
): ListRecord<R, Keys<F>, FilterKeys<F>, SortKeys<F> | N>;
export function defineRecord<R>(definition: AnyDefinition<R>): ListRecord<R> {
  const { fields, locale: language, searchIn, ...rest } = definition;
  const { id, title } = definition;
  const locale = typeof language === "function" ? language : () => language;
  const entries = Object.entries(fields);
  const columns = entries.map(([key, field]) => columnOf(key, { id, title, field, locale }));
  return {
    ...rest,
    fields,
    columns: [...columns.filter((column) => column.pinned), ...columns.filter((column) => !column.pinned)],
    filters: entries.flatMap(([key, field]) => filterOf(key, field, id)),
    sortKeys: [...entries.filter(([, field]) => field.sort).map(([key]) => key), ...(definition.sorts ?? []).map((sort) => sort.key)],
    ...(searchIn === undefined ? {} : { searchIn: searchIn.map((key) => labelled({ key }, fields[key]?.label ?? key)) }),
  };
}

/** What a fact shows: one text per tag, else the cell's text; nothing for an empty value. */
export function factTexts<R>(field: RecordField<R>, row: R, column: ListColumn<R>): string[] {
  if (field.kind === "tags" && field.text === undefined) return shownTexts(field, valueOf(field, row, column.key), undefined);
  const text = column.value?.(row) ?? "";
  return text === "" ? [] : [text];
}
