# fix/plural-allowed-forms

- `pluralFormProblems` allows a leading `zero` form: `DEFAULT_PLURAL_FORMS` lists the allowed counts per locale (en 2-3,
  ru 2-4). Found by running 0.33.0 against Optiomni's locales, where it flagged 25 valid messages. Released as 0.33.1.
