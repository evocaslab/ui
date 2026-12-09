# Brand kit: ui (shared Vue components)

Source of truth for colours, fonts and assets: `brand.yaml`. The name lives in `brand.config.json` (`product`).
`ui` is the short name of the package `@evocaslab/ui`; it is a library, so its mark is a family mark and not a
product logo (see HQ `docs/design/brand-rollout.md`).

- [English](#english)
- [Українською](#українською)

## English

**Audience.** Developers of evocaslab apps (HQ web, teleporto and others) who need a screen part that
already works, is accessible and speaks Ukrainian and English. Their users are never the reader of this page.

**Positioning.** For developers of evocaslab apps who need the same dialog, list, form field or shell in every app,
`ui` is a shared Vue package of components that are tested with axe and the keyboard. Unlike a copy in each app, a fix
reaches every app with one tag bump.

**Mission.** Gives every evocaslab app one set of accessible, tested Vue components, so a screen that works in one app is
never written twice.

**Vision.** A new requirement for a screen (accessibility, language, keyboard) is fixed in one place and reaches every app.

**Values.**

1. **Accessible by default.** Every component passes axe and works with the keyboard before it ships.
2. **Small.** Plain HTML and CSS first; a peer dependency only when a component earns it.
3. **Stable.** Public API is what `src/index.ts` exports; a breaking change is a major version with a migration line.
4. **Plain.** The catalog says what a component is for in one sentence.

**Tagline.** One component. Every app.

**Voice.** Plain, exact, short. Say what a component does and what it needs; no hype.

| Do | Do not |
| --- | --- |
| Write "`UiBanner` shows a dismissible notice" | Write "a powerful, flexible notice solution" |
| Name the prop and its default | Say "configurable" |
| Keep the wordmark lower-case, bold | Stretch, outline, shadow or recolour the mark |

**It is not** a design system for outside products, and not a Vuetify replacement: `vue` and `vuetify` stay peers.

**Mark.** A tile of four rounded blocks in a grid, three light and one dark: the parts of a screen, with the one
piece that is different. Light blocks on the amber tile; the mono version drops the tile and outlines the fourth block.
It reads at 16 px.

**Colour.** One saturated primary (burnt amber, `#A85F00` light, `#FFB43A` dark) with a contrast-tested pair in each
theme. Flat fills, no gradients. A different hue from folio (rust), livery (indigo) and svgward (teal). The same
neutrals as the other evocaslab kits.

**Type.** Inter (OFL-1.1), Latin and Cyrillic, self-hosted; the same family as the other evocaslab kits.

**Files.** `brand.yaml`, `brand.config.json`, `logo-mark.svg`, `logo-mark-mono.svg`, `favicon.svg`, `logo-full.svg`
(uk), `logo-full-en.svg`, `logo-full-en-dark.svg` (for dark pages; the README picks it with `<picture>`),
`logo-animated.svg` (tiles pop in one by one; light and dark by `prefers-color-scheme`, still under
`prefers-reduced-motion`), `fonts/`. Generated files (`brand/generated/`) come from `brandkit build`.

## Українською

**Аудиторія.** Розробники застосунків evocaslab (HQ web, teleporto та інші), яким потрібна частина
екрана, що вже працює, доступна й говорить українською та англійською.

**Позиціювання.** Для розробників застосунків evocaslab, яким у кожному потрібні однакові діалог, список, поле форми чи
оболонка, `ui` — спільний пакет компонентів Vue, перевірених axe та клавіатурою. На відміну від копії в кожному
застосунку, виправлення доходить до всіх одним оновленням тега.

**Місія.** Дає кожному застосунку evocaslab одні доступні, перевірені тестами компоненти Vue, щоб екран, який уже працює
в одному застосунку, не писали вдруге.

**Бачення.** Нова вимога до екрана (доступність, мова, клавіатура) виправляється в одному місці й доходить до кожного
застосунку.

**Цінності.**

1. **Доступність за замовчуванням.** Кожен компонент проходить axe і працює з клавіатури до випуску.
2. **Мало.** Спершу чистий HTML і CSS; залежність лише там, де компонент її вартий.
3. **Стабільно.** Публічний API — це експорт `src/index.ts`; зламна зміна — нова мажорна версія з рядком міграції.
4. **Просто.** Каталог одним реченням каже, для чого компонент.

**Гасло.** Один компонент. Кожен застосунок.

**Голос.** Просто, точно, коротко. Каже, що робить компонент і що йому потрібно; без галасу.

**Знак.** Плитка з чотирьох закруглених блоків у сітці, три світлі й один темний: частини екрана й одна, що відрізняється.
Світлі блоки на бурштиновій плитці; одноколірний варіант — без плитки, четвертий блок лише контуром. Читається на 16 px.

**Колір.** Один насичений основний колір (випалений бурштин, `#A85F00` світлий, `#FFB43A` темний) із перевіреною за
контрастом парою в кожній темі. Інший відтінок, ніж у folio (іржавий), livery (індиго) і svgward (бірюзовий).
