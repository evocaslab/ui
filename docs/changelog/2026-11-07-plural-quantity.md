# feat/plural-quantity

- `uiPlural(count, forms, locale)`: the word for a count from two (`one`, `other`) or three (`one`, `few`, `many`) forms,
  by the locale's CLDR rules. `pluralFormProblems(locales, expected)` returns lines for a count message whose number of
  `|` forms differs from what its locale needs (`DEFAULT_PLURAL_FORMS`: en 2, ru 3, ...); use it in an i18n spec.
- `parseQuantity`, `toMilli`, `fromMilli`, `quantityStep`: decimals typed with a comma or a dot, kept as integer
  thousandths; empty is "by eye", step 50 for g/ml and 1 otherwise.
- Closes `B-261105-plural-forms-check`; part of `B-261105-fractional-quantity-field` (the field component is left).
