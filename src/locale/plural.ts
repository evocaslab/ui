/** Plural forms for hosts without vue-i18n plurals, and a check that locales agree on how many forms a message has. */

/**
 * Pick the word for a count. `forms` is `[one, other]` (two forms) or `[one, few, many]` (three, e.g. `ru`, `uk`).
 * The choice follows the CLDR rules of `locale` (`Intl.PluralRules`): 1 → one, 2 → few, 5 → many, 1.5 → the last form.
 */
export function uiPlural(count: number, forms: readonly string[], locale = "en"): string {
  const last = forms.length - 1;
  if (last < 0) {
    return "";
  }
  const category = new Intl.PluralRules(locale).select(count);
  const index = ((): number => {
    if (category === "one") {
      return 0;
    }
    if (category === "few" && forms.length >= 3) {
      return 1;
    }
    return last;
  })();
  return forms[index] ?? "";
}

/**
 * How many `|`-separated forms a count message may have per locale (vue-i18n picks the form by position). A leading
 * `zero` form is allowed, so English is `one | other` or `zero | one | other`; Russian and Ukrainian are
 * `one | other`, `zero | one | other` or `zero | one | few | many`.
 */
export const DEFAULT_PLURAL_FORMS: Readonly<Record<string, number | readonly number[]>> = {
  en: [2, 3],
  de: [2, 3],
  ru: [2, 3, 4],
  uk: [2, 3, 4],
};

type Messages = Readonly<Record<string, unknown>>;

function flatten(messages: Messages, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix === "" ? key : `${prefix}.${key}`;
    if (typeof value === "string") {
      out.set(path, value);
    } else if (typeof value === "object" && value !== null) {
      for (const [inner, text] of flatten(value as Messages, path)) {
        out.set(inner, text);
      }
    }
  }
  return out;
}

/**
 * Compare the plural forms of every message that has `|` in at least one locale. Returns one line per problem
 * (`ru: items.count has 5 forms, expected 2 or 3 or 4`); an empty list means the locales agree. Use it in a test:
 * `expect(pluralFormProblems({ en, ru })).toEqual([])`. Locales missing from `expected` are not checked for the count,
 * only for presence of the plural.
 */
export function pluralFormProblems(
  locales: Readonly<Record<string, Messages>>,
  expected: Readonly<Record<string, number | readonly number[]>> = DEFAULT_PLURAL_FORMS,
): string[] {
  const flat = new Map(Object.entries(locales).map(([name, messages]) => [name, flatten(messages)]));
  const plural = new Set<string>();
  for (const messages of flat.values()) {
    for (const [key, text] of messages) {
      if (text.includes("|")) {
        plural.add(key);
      }
    }
  }
  const problems: string[] = [];
  for (const key of [...plural].sort()) {
    for (const [name, messages] of flat) {
      const text = messages.get(key);
      if (text === undefined) {
        problems.push(`${name}: ${key} is missing`);
        continue;
      }
      const want = expected[name];
      const allowed = want === undefined ? undefined : ([] as number[]).concat(want);
      const have = text.split("|").length;
      if (allowed !== undefined && !allowed.includes(have)) {
        problems.push(`${name}: ${key} has ${have.toString()} forms, expected ${allowed.join(" or ")}`);
      }
    }
  }
  return problems;
}
