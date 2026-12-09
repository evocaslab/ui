# Worst-case demo data

The demo's examples read their records from one place, `demo/data/` (`demoData`). A dev-only switch in the URL swaps
that data whole, so every page that shows records can be looked at with the data that breaks layouts, without editing
an example.

## The switch

Put `?data=<mode>` before the hash: `http://localhost:5173/?data=worst#/list-table`. Moving to another page and a
reload keep it, because it is in the URL.

| Mode | What the examples get |
| --- | --- |
| (none) | the ordinary sample (`demo/data/sample.ts`); the visual baselines are taken with it |
| `worst` | the worst-case fixture (`demo/data/worst.ts`), built from the catalogue below |
| `empty` | every list empty (count 0); the account has a name only |
| `one` | one record per list (count 1) |

The switch is on in `just demo` and in local builds (`just demo-build`, Playwright). The public docs site is built with
`UI_DEMO_SITE_URL` set, which turns it off (`__DEMO_DATA_SWITCH__` in `demo/vite.config.ts`), so that bundle drops the
fixture. The package never ships `demo/` (`package.json` `files`).

Pages that honour it (their examples show records): `list-table`, `list-engine`, `list-helpers`, `list-group-edit`,
`list-views`, `dashboard-parts`, `user-menu`. The other pages have no records to swap (a dialog, a field, a composable),
or keep their own fixed data on purpose (`list-performance` measures 10 000 rows).

## The check

`e2e/worst-case.spec.ts` opens every demo page with `?data=worst` at 320 px and at 200 % text (root font-size 200 %,
WCAG 1.4.4) and fails on a page that scrolls sideways, a control cut off by the viewport or by a clipping box, text
wider than its own box, or a shown image that did not load. Its allowlist and its known breaks (each with a backlog
item) are at the top of the spec.

## The catalogue

Each value is plausible or a real limit, never random filler. The lists in `demo/data/worst.ts` are built by cycling
these values, so a run is stable.

| Kind | Values | Why |
| --- | --- | --- |
| Names | `Hubert Blaine Wolfeschlegelsteinhausenbergerdorff`; `Олександра-Вікторія Костянтинопольська-Новомиргородська`; `O`; `Мар'яна О'Коннор`; `李小龍`; `محمد بن عبد الله`; `Марія 🌻 Шевченко`; empty | a long real surname, a double Ukrainian name, one letter, apostrophes, CJK, right-to-left, an emoji, a missing name |
| Identifiers | `INC-2026-000001-UA-KYIV-REGIONAL`; a UUID; the IBAN `UA213223130000026007233566001`; `7` | an unbroken long key, a 36-character id, an account number, one character |
| Labels (uk) | `Департамент міжнародного співробітництва та європейської інтеграції`; `Найвідповідальніший`; `Невідкладне повідомлення про перевищення ліміту` | the long words a translation brings |
| Labels (en) | `Department of International Cooperation and European Integration`; `Telecommunications`; `Urgent notice: the monthly quota has been exceeded` | the same in English |
| Titles | long uk and en sentences; a 100-character URL; `Не працює вхід 🔒🙈`; `Ж`; a Chinese sentence | wrapping, an unbreakable token, emoji, one letter |
| Places | `Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch`; `Кам'янець-Подільський`; `Ü`; `Bad Münstereifel`; country `United Kingdom of Great Britain and Northern Ireland` | the longest place name in use, hyphen and apostrophe, one letter |
| Counts | 0, 1, 2, 5, 21 (list sizes: `empty`, `one`, 2 orders, 5 people, 21 tasks and places) | Ukrainian plurals: one (1, 21), few (2), many (0, 5) |
| Numbers | `9 999 999 999.99`; `-0.01`; `0`; a stat count `1 234 567 890` | the widest total, a cent below zero, zero, a ten-digit count |
| Dates | `2024-02-29`; `2026-12-31`; `1970-01-01`; `2099-12-31` | a leap day, a year's end, the epoch, a far future |
| Missing fields | a ticket owner `""` (unassigned); an account without e-mail or photo (`empty`) | optional fields left out |
| Long e-mail | `oleksandra-viktoriia.kostiantynopolska-novomyrhorodska.office@regional-state-administration-office.example.com` | a 64-character local part and a long domain |
| Broken image | avatar `./missing-avatar.png` | a photo that fails to load must fall back to the initials |
| Big lists | 1,000 tickets | paging, virtual rows and counts at size |
