// Smell rules only (HQ practices/refactoring-and-smells.md, smell-to-rule): size and complexity at the rules' defaults.
// Types are checked by vue-tsc, formatting by prek, so nothing else is switched on here.
import vue from "eslint-plugin-vue";
import vueA11y from "eslint-plugin-vuejs-accessibility";
import tseslint from "typescript-eslint";

export default [
  { ignores: ["node_modules/**", ".worktrees/**", "dist/**", "demo/dist/**", "test-results/**", "playwright-report/**"] },
  ...vue.configs["flat/base"],
  // Accessibility rules for templates (HQ practices/accessibility.md).
  ...vueA11y.configs["flat/recommended"],
  {
    files: ["**/*.vue"],
    rules: {
      // Raw markup is an XSS path (HQ practices/web-app-security.md, rule 3); a line that needs it says why it is safe.
      "vue/no-v-html": "error",
      // A label that wraps its control is valid HTML (the accessible name comes from nesting); `for` + id is the other
      // way. The default demands both at once, which fails every correct wrapping label.
      "vuejs-accessibility/label-has-for": ["error", { required: { some: ["nesting", "id"] } }],
      // Components take `role`/`autofocus` as props (a user menu's role label, a field that focuses on open); only
      // native elements are checked.
      "vuejs-accessibility/aria-role": ["error", { ignoreNonDOM: true }],
      "vuejs-accessibility/no-autofocus": ["error", { ignoreNonDOM: true }],
      // Off, one line: the rule has no options and flags every container that catches a bubbling keydown for roving
      // focus or Escape (nav, menus, dialogs, forms); the keys come from focusable children, and `role="presentation"`
      // would strip the landmark. Click handlers on static elements stay errors through `click-events-have-key-events`
      // and `interactive-supports-focus`.
      "vuejs-accessibility/no-static-element-interactions": "off",
    },
  },
  { files: ["**/*.ts"], languageOptions: { parser: tseslint.parser } },
  { files: ["**/*.vue"], languageOptions: { parserOptions: { parser: tseslint.parser } } },
  {
    files: ["src/**/*.{ts,vue}", "demo/**/*.{ts,vue}"],
    rules: {
      complexity: "error",
      "max-params": "error",
      "max-depth": "error",
      "max-lines-per-function": "error",
      "vue/max-props": "error",
      "vue/max-template-depth": "error",
    },
  },
];
