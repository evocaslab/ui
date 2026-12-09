---
id: 0001-language-picker
status: accepted
date: 2026-11-22
reopen_when: an app needs a flag as the only label, or a picker shape the three count bands below cannot cover
---

# 0001: The language picker scales with the number of languages; flags are opt-in

Status: accepted (R-2611221023-c4fd). Component: `UiLanguageSwitch` (catalog: [components.md](../components.md)).

## Context

Every app and every generated artifact (reports, brand books, atlases) of the managed repos needs a way to pick the
language. The first version offered a menu or an inline group of native names. Two needs came on top: an optional
flag next to each language, and a picker that stays usable from 2 to 20+ languages.

## Considered options

Summary of the choices argued under Decision below.

| Option | Outcome |
| --- | --- |
| **Text autonyms, flags only on opt-in with an app-given region; shape by count** (chosen) | neutral by default, scales from 2 to 20+ languages |
| A flag for each language, always shown | rejected: a flag stands for a state, not a language, and can read as a political signal |
| One fixed shape (only a menu or only an inline group) | rejected: an inline group does not fit 5+ names, scanning 12+ names in a menu is slow |

## Decision

### Language is not country

- A flag stands for a state, a language is not a state. English is spoken in the US, the UK, Australia and India;
  Spanish in 20 countries; Ukrainian and Russian cross many borders; Switzerland has four official languages and
  Belgium three. Any flag for "English" is a choice that excludes the others.
- A flag is also a political signal. Flag for Russian, for Ukrainian, for Catalan or Kurdish: the user may read it as
  a statement about a state, a war or a minority. A neutral text name carries no such claim.
- W3C and GOV.UK guidance ([sources](#sources)) says the same: flags represent countries, not languages; label each
  language in its own language.

So the default is **no flags**. A flag is shown only when the app opts in (`flags`) **and** gives a region for that
locale (`LocaleOption.flag`, an ISO 3166 code such as `UA`). A locale without a region, or one the lib has no drawing
for, shows no flag. The app, not the lib, decides which country stands for which language. The text name always stays:
a flag is `aria-hidden` and never the only label (the accessible name, the tooltip and voice control all use the name).
Good uses of flags: a regional storefront or a country site, where a country is really meant. Bad uses: "the English
flag", a flag in place of a name, a flag where one country is chosen for a language that many share.

The drawings are small SVG shapes shipped in the lib (`src/locale/flags.ts`): no network, no emoji (emoji flags are a
font glyph, show as two letters on Windows and differ per platform). Only a few regions are drawn; add one when an
app needs it.

### Show the autonym, with `lang`

Each option shows the language's own name ("Deutsch", "Українська", "العربية"), not a translation ("German"): a user
who cannot read the current interface language still finds their own. Each option carries its own `lang` (screen
readers switch voice, hyphenation and font selection are right) and `dir="rtl"` for right-to-left languages
(`localeDirection`, or `LocaleOption.dir`). The short form on the button ("Eng", "Укр") is the `short` field.

### Segmented, menu or filtered menu

| Languages | Shape | Why |
| --- | --- | --- |
| 2 to 4 | segmented radio group | all choices visible, one click, native radios, one tab stop; fits a header or a small card |
| 5 to 11 | menu button, `menuitemradio` items | a list of full names does not fit inline; the APG menu button pattern |
| 12 or more | menu with a filter field | scanning 12+ names is slow; typing a few letters (name, short name or code, case and accents ignored) narrows it |

`variant="auto"` picks by count with `segmentedMax` (default 4) and `searchMin` (default 12); `variant="menu"` or
`"segmented"` overrides it, `searchable` forces the filter on or off. The default `variant` stays `"menu"` (not
`"auto"`) so existing consumers do not change shape when they update; new screens should pass `variant="auto"`.
The filter field is the first stop in the open menu; ArrowDown enters the list, ArrowUp on the first item returns,
Enter picks the first match, Escape closes and returns focus to the button, a letter typed on an item goes to the field.
The no-match message is a `role=status`. Texts (`filter`, `noMatch`) come from `uiLocaleConfigKey`.

### Formats are separate from language

The picker chooses the language of the text. Number, date, currency and unit formats follow the locale's `Intl`
formatting (`Intl.NumberFormat`, `Intl.DateTimeFormat`) and may be a separate setting, for example "English with
European dates". Do not infer one from the other, and never from the flag's country.

### Per-key fallback

A language that lacks some translation keys falls back **per key** to the default language, not per page: a missing
string shows the default text rather than a key or nothing, and a half-translated language is still offered. Report
missing keys in a spec (as the plural-forms check does), not at runtime.

## HTML-only artifacts (static sites, reports, atlases)

An artifact without Vue cannot use the component. The lib ships a framework-free variant (CSS plus a script under 2 KB:
[static-language-picker.md](../static-language-picker.md)); it follows this pattern: the same labels (autonyms), each link or option with `lang` (and `dir`), `aria-current="true"` or
`aria-checked` on the current one, a text name always visible, flags off unless the artifact is a country site. Up to 4
languages: a plain list of links (`<a hreflang lang href>`) or a radio fieldset; more: a native `<select>` with
`<option lang>` (accessible and works without script).
## Consequences

- Apps opt in to flags per call; nothing changes for current consumers (`flags` off, `variant` default `"menu"`).
  A menu of 12+ languages now has a filter even without `variant="auto"` (override with `:searchable="false"`).
- The menu markup gained a wrapper: the `role=menu` element is now the inner list, inside the `.ui-choice__menu` panel.
  CSS written against `.ui-choice__menu` as the list should target `.ui-choice__list`.
- Theme switch shares the control and is unchanged.

## Sources

- [W3C Internationalization: Indicating the language of a link destination](https://www.w3.org/International/questions/qa-link-lang.en.html): flags are countries, not languages.
- [GOV.UK: Tag content with international language codes](https://www.gov.uk/government/publications/open-standards-for-government/language-tags): language tags on content.
- [U.S. Web Design System: Select a language](https://designsystem.digital.gov/patterns/select-a-language/three-or-more-languages/): label each language in its own language; patterns by count.
- [Peter Hilton: Language selection](https://hilton.org.uk/blog/language-selection): the case against flags and for names.
- [456 Berea Street: Indicating language choice: flags, text, both, neither?](https://456bereastreet.com/archive/200604/indicating_language_choice_flags_text_both_neither)
- [WAI-ARIA Authoring Practices: Menu button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)
