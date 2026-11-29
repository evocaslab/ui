import { toValue, type MaybeRefOrGetter } from "vue";

/**
 * Typed app texts without vue-i18n: `t()` accepts only the keys of the default locale, a missing text in another
 * locale falls back to the default one, and `{name}` placeholders are filled from `params`.
 */

/** Texts of one locale, by key. */
export type Messages<K extends string = string> = Readonly<Record<K, string>>;

export interface TranslatorOptions<K extends string> {
  /** The default locale's texts; their keys are the only keys `t()` takes. */
  defaults: Messages<K>;
  /** The other locales' texts by code (`uk`, `pt-BR`); a key missing here uses `defaults`. */
  locales?: Readonly<Record<string, Partial<Messages<K>>>>;
  /** The locale in use (`useLocale().locale`); `pt-BR` uses `pt` when only that is given. */
  locale: MaybeRefOrGetter<string>;
}

export type TranslateParams = Readonly<Record<string, string | number>>;

/** The texts of a locale: an exact code (any case, `_` or `-`), else its primary language, else none. */
function textsFor<K extends string>(locales: TranslatorOptions<K>["locales"], code: string): Partial<Messages<K>> | undefined {
  if (locales === undefined) return undefined;
  const norm = (value: string): string => value.toLowerCase().replace(/_/g, "-");
  const wanted = norm(code);
  const primary = wanted.split("-")[0] ?? wanted;
  const entries = Object.entries(locales);
  return (entries.find(([key]) => norm(key) === wanted) ?? entries.find(([key]) => norm(key) === primary))?.[1];
}

/** Fill `{name}` placeholders; an unknown one stays as written, so a missing param shows instead of vanishing. */
export function fillPlaceholders(text: string, params: TranslateParams = {}): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(params, name) ? String(params[name]) : whole));
}

/** Make `t(key, params?)`; a key unknown at run time gives the key itself. Reading the locale inside `t` keeps a template that calls it in step with a locale change. */
export function createTranslator<K extends string>(options: TranslatorOptions<K>): (key: K, params?: TranslateParams) => string {
  return (key, params) => {
    const local = textsFor(options.locales, toValue(options.locale))?.[key];
    // `defaults[key]` is undefined only for a key the types refused (data from outside): show the key itself.
    const fallback: string | undefined = options.defaults[key];
    return fillPlaceholders(local ?? fallback ?? key, params);
  };
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();
}

/**
 * Compare every locale with the default one. Returns one line per problem (`uk: missing files.title`, `uk: extra
 * old.key`, `uk: files.count has placeholders {n}, default has {count}`); an empty list means they agree. Use it in a
 * test, `expect(localeParityProblems(en, { uk, ru })).toEqual([])`, or call `expectLocaleParity` from
 * `@evocaslab/ui/testing`.
 */
export function localeParityProblems(defaults: Readonly<Record<string, string>>, locales: Readonly<Record<string, Readonly<Record<string, string>>>>): string[] {
  const problems: string[] = [];
  const keys = Object.keys(defaults);
  for (const [code, texts] of Object.entries(locales)) {
    for (const key of keys) {
      const text = texts[key];
      if (text === undefined) {
        problems.push(`${code}: missing ${key}`);
        continue;
      }
      const want = placeholders(defaults[key] ?? "").join(",");
      const got = placeholders(text).join(",");
      if (want !== got) problems.push(`${code}: ${key} has placeholders {${got}}, default has {${want}}`);
    }
    for (const key of Object.keys(texts)) {
      if (!Object.hasOwn(defaults, key)) problems.push(`${code}: extra ${key}`);
    }
  }
  return problems;
}
