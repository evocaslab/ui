// docs/components.index.json: the catalog in under 20 KB, so that an agent reads it whole, picks a part and then reads
// that one record of components.json. Parts are grouped by family; `requires`, `experimental` and `deprecated` list the
// exceptions only. Dev-only: not in the package.
import { PEERS, type Facts, type Peer } from "./catalogFacts";

export interface IndexedPart extends Facts {
  name: string;
  job: string;
}

export interface CatalogIndex {
  package: string;
  read: string;
  /** family -> component name -> the job it does */
  families: Record<string, Record<string, string>>;
  /** peer -> the parts that need it; a part in no list needs only `vue` */
  requires: Partial<Record<Peer, string[]>>;
  experimental: string[];
  deprecated: string[];
}

export function buildIndex(parts: readonly IndexedPart[]): CatalogIndex {
  const families: CatalogIndex["families"] = {};
  for (const part of parts) {
    const family = (families[part.family] ??= {});
    family[part.name] = part.job;
  }
  const named = (test: (part: IndexedPart) => boolean): string[] => parts.filter(test).map((part) => part.name);
  const requires: CatalogIndex["requires"] = {};
  for (const peer of PEERS) requires[peer] = named((part) => part.requires.includes(peer));
  return {
    package: "@evocaslab/ui",
    read: "Find the job here, then read that one record in components.json (props, events, slots).",
    families,
    requires,
    experimental: named((part) => part.status === "experimental"),
    deprecated: named((part) => part.status === "deprecated"),
  };
}

/** One component per line: readable and diffable, and still small. */
export function renderIndex(index: CatalogIndex): string {
  const text = (value: unknown): string => JSON.stringify(value);
  const families = Object.entries(index.families).map(([family, parts]) => {
    const lines = Object.entries(parts).map(([name, job]) => `${text(name)}:${text(job)}`);
    return `${text(family)}:{\n${lines.join(",\n")}\n}`;
  });
  return [
    "{",
    `"package":${text(index.package)},`,
    `"read":${text(index.read)},`,
    `"families":{\n${families.join(",\n")}\n},`,
    `"requires":${text(index.requires)},`,
    `"experimental":${text(index.experimental)},`,
    `"deprecated":${text(index.deprecated)}`,
    "}\n",
  ].join("\n");
}

// Words that say nothing about which part is wanted.
const STOP = new Set(
  "a an and are as at be before by can do for from her his i in into is it its me my need needs of on one or our out show shows that the their them then there this to us user users want we when which while who with".split(
    " ",
  ),
);

/** Lower-case words, a plural or `-ing` ending taken off, camel-case names split. */
export function words(text: string): string[] {
  return text
    .replaceAll(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== "" && !STOP.has(word))
    .map((word) => (word.length > 4 ? word.replace(/(ing|es|s|e|ed)$/, "") : word.replace(/(?<=..)s$/, "")));
}

/**
 * The parts that fit a job sentence, best first: every shared word counts more the fewer parts have it; a tie goes to
 * the part with the shorter text, which matches more of itself.
 */
export function findParts(index: CatalogIndex, sentence: string, limit = 3): string[] {
  const parts = Object.entries(index.families).flatMap(([family, members]) =>
    Object.entries(members).map(([name, job]) => ({ name, bag: new Set(words(`${name.replace(/^Ui/, "")} ${family} ${job}`)) })),
  );
  const count = new Map<string, number>();
  for (const { bag } of parts) for (const word of bag) count.set(word, (count.get(word) ?? 0) + 1);
  const asked = [...new Set(words(sentence))];
  return parts
    .map(({ name, bag }) => ({
      name,
      size: bag.size,
      score: asked.reduce((sum, word) => sum + (bag.has(word) ? Math.log(1 + parts.length / (count.get(word) ?? 1)) : 0), 0),
    }))
    .filter((part) => part.score > 0)
    .sort((a, b) => b.score - a.score || a.size - b.size || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((part) => part.name);
}
