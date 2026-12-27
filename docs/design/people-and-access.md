# People and access: five screens

Design, 2026-12-27. Status: **proposal**. One part is built (`UiShownOnceLink`, its tests never run); the rest waits
for the permissions model and the users library that the server side decides ([Open](#open-decisions)).

The people, groups and addresses below are invented.

## What consumer apps do today

Consumer apps build their own people, invite and group screens. They share: a name, a sign-in name or e-mail, a role
or two, "active or not", a confirm before a risky step, and a link or code that is shown once. They differ in what a
role is and what a group means. So the library draws rows, choices and sentences the server sends; it never holds a
role name, a permission name or a rule.

## Rules for all five

- **The screen protects nothing.** It shows what the server allows. Every write is checked again by the server.
- **The server says what may be done**, per row: an action is offered only when the server lists it. A listed action may
  carry `blocked` with a reason; the control is then shown, focusable, with `aria-disabled="true"` and the reason as
  visible text tied by `aria-describedby`. A plain `disabled` control is not used: a keyboard user never meets it.
- **A dangerous step says what will happen before it happens.** The sentence comes from the server (`effects`, with
  counts), shown in `UiConfirmDialog` (`destructive`, focus on Cancel). The screen does not work it out.
- **Undo where the server can really revert**: `useToasts().pushUndo` with the server's `undo` handle (10 s). No handle,
  no Undo button; the confirm text then says "This cannot be undone."
- **A fresh proof** (`step_up_required`) opens `UiStepUpHost`, then the same request runs again.
- **Stale data**: each row has a `version`; a `conflict` answer reloads and says "This changed meanwhile. Check and try
  again."
- **No existence leaks**: for a thing the viewer may not know about, the server answers "not found" and the screen
  shows the `gone` state, not "no access".
- **Nothing is optimistic.** A control shows the stored value until the server confirms; it is `aria-busy` meanwhile.

### Shared states and texts

`UiPageList` / `UiPageDetail` with `status` cover loading, empty, error, forbidden and gone. Library defaults stay;
these are the words the apps pass.

| State | English | Ukrainian |
| --- | --- | --- |
| loading | Loading | Завантаження |
| error | This page could not be loaded. / Try again | Не вдалося завантажити сторінку. / Спробувати ще |
| no right to see it | You do not have access to this page. | У вас немає доступу до цієї сторінки. |
| gone | This page was not found. | Такої сторінки немає. |
| conflict | This changed meanwhile. Check and try again. | Тим часом це змінилося. Перевірте й спробуйте ще раз. |
| write failed | Nothing was changed. Try again. | Нічого не змінено. Спробуйте ще раз. |
| no undo | This cannot be undone. | Це не можна скасувати. |

Keyboard and screen reader, everywhere: the page has one `h1`; lists and tables are named; a dialog returns focus to the
control that opened it; when a row is removed, focus goes to the next row (`focusAfterRemove`), else to the list
heading; results are announced by the toast's `role="status"`, refusals by `role="alert"`. Phone (under 600 px): one
column, 44 px targets, row actions fold into the `UiRowActions` menu with risky ones apart, nothing scrolls sideways.

## 1. People list

**Task:** find a person and see or change what they are here.

**Smallest layout:** `UiPageList` "People" with one main action "Invite a person"; search; columns Name (with "You"),
Sign-in, Groups, Status. A row opens the person's details (`UiDetailsDialog` or a detail page): groups, one-off
exceptions, sign-in status and the actions. No role select or switch in the row: a change that takes access away needs
its sentence first.

| State | What shows |
| --- | --- |
| loading | list skeleton |
| empty (nobody at all) | cannot happen for a signed-in viewer; treated as one |
| one (only you) | the row "You" and the text "Only you so far." with "Invite a person" |
| many | paged and searchable; "No people match." with "Clear" when a search finds none |
| error | error state with "Try again" |
| refused (a change) | the reason from the server as an alert above the list; the row keeps its stored value |
| no right to see it | `forbidden`; the app also hides the menu entry |

**Texts**

| Key | English | Ukrainian |
| --- | --- | --- |
| title | People | Люди |
| invite | Invite a person | Запросити людину |
| you | You | Ви |
| only you | Only you so far. | Поки що тут лише ви. |
| no match | No people match. | Нікого не знайдено. |
| status | Active · Invited · Paused · Leaving on {date} | Активний доступ · Запрошення надіслано · Доступ призупинено · Буде видалено {date} |
| pause | Pause {name} | Призупинити доступ: {name} |
| resume | Restore access for {name} | Відновити доступ: {name} |
| remove | Remove {name} | Видалити: {name} |
| remove, confirm | Remove Olena Kovalenko? They will be signed out now and lose access to 2 groups and 1 shared list. The account is deleted on 3 January; until then you can undo this. | Видалити: Олена Коваленко? Вихід з усіх пристроїв відбудеться зараз, доступ до 2 груп і 1 спільного списку зникне. Обліковий запис буде стерто 3 січня; до того це можна скасувати. |
| last admin | Olena Kovalenko is the only administrator. Make someone else an administrator first. | Олена Коваленко — єдиний адміністратор. Спочатку призначте ще когось. |
| removed | Removed. You can undo this until 3 January. | Видалено. Скасувати можна до 3 січня. |

The sentences with names and counts are built by the server in the viewer's language, or sent as a code with values
the app formats with `plural`; the screen only places them.

**Keyboard and screen reader:** the list engine's (search, arrows in the row group, Enter opens). Row actions are named
with the person ("Remove Olena Kovalenko"). Status is a word, never a colour alone.

**Phone:** rows become cards: name, sign-in, groups on one wrapped line, status.

**Parts:** `UiPageList`, `UiListView`, `UiRowActions`, `UiDetailsDialog`, `UiConfirmDialog`, `UiStepUpHost`, toasts.
**Missing:** nothing.

**Server sends:** a list page of `{ id, version, name, signIn, isYou, status, statusDate?, groups: [{ id, name }],
actions: [{ key, blocked?: { code, text }, effects?: string[], undo: boolean }] }`; `canInvite`; on a write: the new
row and an optional `undo: { handle, until }`.

## 2. Invite a person

**Task:** let one new person in with the right access.

**Smallest layout:** `UiFormDialog`: "E-mail" (only when the app binds invites to an address), "Groups"
(`UiMultiSelectField`, only those the viewer may give), one line "They will be able to: …" from the server for the
chosen groups, "Create invitation". Then the same dialog shows `UiShownOnceLink` and "Done". Waiting invitations are a
second list under People with "Cancel invitation" and "New link".

| State | What shows |
| --- | --- |
| loading | the group field is busy; submit waits |
| empty (no group to give) | "You cannot give access to any group." and no submit |
| one group | it is chosen and still shown |
| many | a multi-select with its own filtering |
| error | the alert in the dialog; the typed values stay |
| refused | the server's reason in the alert, or under the field it concerns ("This person is already here.") |
| no right | the "Invite a person" button is not offered |

**Texts**

| Key | English | Ukrainian |
| --- | --- | --- |
| title | Invite a person | Запросити людину |
| email | E-mail | Електронна пошта |
| groups | Groups | Групи |
| may | They will be able to: {list} | Ця людина зможе: {list} |
| submit | Create invitation | Створити запрошення |
| link label | Invitation link | Посилання-запрошення |
| link note | Shown only now. Anyone who has it can join, once, until {date}. | Показується лише зараз. За ним можна приєднатися один раз до {date}, і це зможе будь-хто, хто його має. |
| link note, bound | Shown only now. It works once, for {email}, until {date}. | Показується лише зараз. Спрацює один раз, лише для {email}, до {date}. |
| done | Done | Готово |
| cancel invite | Cancel the invitation for {who}? The link will stop working. | Скасувати запрошення для {who}? Посилання перестане працювати. |
| none to give | You cannot give access to any group. | Ви не можете надати доступ до жодної групи. |

**Keyboard and screen reader:** focus starts in the first field; Enter submits; after creation focus goes to the link
field, which selects itself; the note is the field's description. Esc before "Done" closes: the link is gone, so "New
link" is the way back, and the note has already said it is shown only now.

**Phone:** the dialog is full width; buttons stack.

**Parts:** `UiFormDialog`, `UiTextField`, `UiMultiSelectField`, `UiShownOnceLink` (new, built), `UiListView`.

`UiShownOnceLink`: props `value`, `label`, `note`, `copyText?`; events `copied`, `failed`. All words come from the app.
The same part serves a password reset link and a join code.

**Server sends:** `options`: groups the viewer may give `{ id, name, may: string[] }`; `bindEmail: boolean`; on create
`{ link, expiresAt }`, once; the waiting list `{ id, who?, groups, createdBy, expiresAt, actions }`.

## 3. Groups

**Task:** give the same access to several people at once.

**Smallest layout:** `UiPageList` "Groups" (name, people count, what it may do in one line, "Managed outside" when it
comes from a sign-in provider). A group opens a `UiPageDetail`: "May do" (read-only sentences with a link to screen 4)
and "People", with "Add people" (`UiFormDialog` with `UiMultiSelectField`) and "Remove from group" per row.

| State | What shows |
| --- | --- |
| loading | skeleton |
| empty (no groups) | "No groups yet." with "New group" if allowed |
| one | a list of one |
| many | searchable, paged; inside a group the people are searchable too |
| group with nobody | "Nobody is in this group." with "Add people" |
| error / conflict | error state, or the conflict text and a reload |
| refused | the reason as an alert |
| no right | `forbidden`; a viewer who may see but not change gets no action buttons |
| managed outside | "Members come from your sign-in provider. Change them there." and no add or remove |

**Texts**

| Key | English | Ukrainian |
| --- | --- | --- |
| title | Groups | Групи |
| empty | No groups yet. | Груп ще немає. |
| new | New group | Нова група |
| add | Add people | Додати людей |
| nobody | Nobody is in this group. | У цій групі нікого немає. |
| may | People in this group may: | Учасники цієї групи можуть: |
| outside | Members come from your sign-in provider. Change them there. | Склад групи керується вашою системою входу. Змінюйте його там. |
| remove one, confirm | Remove Taras Bondar from Editors? They will no longer be able to edit recipes. | Прибрати: Тарас Бондар із групи «Редактори»? Редагувати рецепти ця людина вже не зможе. |
| delete group, confirm | Delete Editors? 4 people will lose what it gives. | Видалити групу «Редактори»? 4 людини втратять надані нею права. |
| removed | Removed from the group. | Прибрано з групи. |

A removal that takes nothing away (another group gives the same) says so: "They keep this access through Owners." /
"Цей доступ лишається завдяки групі «Власники».".

**Keyboard and screen reader:** as screen 1; "Remove Taras Bondar from Editors" is the button's name.

**Phone:** cards; "Add people" stays on top.

**Parts:** `UiPageList`, `UiPageDetail`, `UiListView`, `UiFormDialog`, `UiMultiSelectField`, `UiConfirmDialog`,
`UiBanner`. **Missing:** nothing. For more than a few hundred people the add dialog needs a multi-select that asks the
server while typing; do not build it before an app needs it.

**Server sends:** groups `{ id, version, name, count, may: string[], source: "local" | "outside", actions }`; a group's
people with per-row `actions` and `effects`; `candidates` (people the viewer may add).

## 4. Who may do what

**Task:** see at a glance which groups may do which things, and who could do a given thing.

**Smallest layout:** a page with one table: rows are things in plain words, grouped by subject ("Recipes: read, edit,
delete"); columns are groups. A cell says "Yes", "Own only", "Some" (with the places listed on open) or "—".
Read-only in the first version: access is changed by moving people between groups (screen 3). A person picker above the
table shows one column "Taras Bondar" with "through Editors" under each "Yes".

| State | What shows |
| --- | --- |
| loading | table skeleton |
| empty | "Nothing to show yet." |
| one group | two columns |
| many | the first column stays put; more than 6 groups: choose which to compare (`UiChipFilter`) |
| error | error state |
| refused | n/a while read-only |
| no right | `forbidden`; "See my own access" stays reachable for everyone |

**Texts**

| Key | English | Ukrainian |
| --- | --- | --- |
| title | Who may do what | Хто що може |
| thing | What | Дія |
| yes / no | Yes / No | Так / Ні |
| own | Own only | Лише своє |
| some | Only in {places} | Лише в: {places} |
| through | through {group} | завдяки групі «{group}» |
| exception | exception until {date} | виняток до {date} |
| person | Show one person | Показати одну людину |
| mine | See my own access | Мої права |

**Keyboard and screen reader:** a real `<table>` with a caption, column headers and row headers (`scope`), so a screen
reader says "Editors, delete recipes, No". "—" is drawn, "No" is read. A cell with detail holds a button. Not an ARIA
grid: nothing is edited.

**Phone:** no sideways scrolling: one group at a time (a `UiSelectField` picks it), shown as a list of things with
"Yes" or "No".

**Parts:** `UiPageReading` or `UiPageDetail`, `UiChipFilter`, `UiSelectField`. **Missing:** `UiAccessMatrix`, not built
until the model says what a cell can be. `UiDataTable` has no row headers and no row groups.

```ts
type AccessCell =
  | { state: "no" }
  | { state: "yes" | "own"; through?: string; until?: string }
  | { state: "some"; places: readonly string[]; through?: string; until?: string };
interface AccessRow { id: string; label: string; section: string; cells: Readonly<Record<string, AccessCell>> }
// props: caption: string, columns: readonly { id: string; label: string }[], rows: readonly AccessRow[], text?
// emits: cell: [rowId: string, columnId: string]
```

A column or row with no cell reads "No": the component never guesses a "Yes".

**Server sends:** `columns`, `rows` as above, already in words and already limited to what the viewer may know.

## 5. Why was I refused

**Task:** understand why something is not allowed and what to do next.

**Smallest layout:** where the refusal happens, never a page of its own: a short title, one or two sentences, one next
step. In a page's `forbidden` slot, in a dialog's alert, or under a blocked control. An administrator looking at a
person sees the same sentences for that person.

| State | What shows |
| --- | --- |
| loading | "Checking" under the title; the refusal itself is already shown |
| empty (no reason given) | "You cannot do this. Ask an administrator." |
| one reason | the sentence and its next step |
| many | the closest way in first; the others under "Other reasons" (`UiCollapsible`) |
| error (the reason did not load) | the general sentence; no error about the error |
| no right to know | the general sentence, or "not found" when the thing itself is hidden |

**Texts** (by reason code; the server sends the code and the names)

| Code | English | Ukrainian |
| --- | --- | --- |
| title | You cannot do this | Ця дія вам недоступна |
| `not_given` | None of your groups may {action}. Editors may. | Жодна з ваших груп не дає права: {action}. Це можуть учасники групи «Редактори». |
| `elsewhere` | You may {action} in {yours}, not in {this}. | У вас є право «{action}» в «{yours}», але не в «{this}». |
| `own_only` | You may {action} only what you made yourself. | Право «{action}» поширюється лише на створене вами. |
| `expired` | Your access ended on {date}. | Ваш доступ закінчився {date}. |
| `not_yet` | Your access starts on {date}. | Ваш доступ почнеться {date}. |
| `taken_away` | This was turned off for you. | Цю можливість для вас вимкнено. |
| `paused` | Your access is paused. | Ваш доступ призупинено. |
| `narrow_token` | This key may do less than you may. | Цей ключ має менше прав, ніж ви. |
| `step_up` | Confirm it is you to continue. | Підтвердьте, що це ви, щоб продовжити. |
| unknown code | You cannot do this. Ask an administrator. | Ця дія вам недоступна. Зверніться до адміністратора. |
| next step | Ask {name} for access. | Попросіть доступ: {name}. |

"Editors may" and "{name}" are sent only when the viewer may know them.

**Keyboard and screen reader:** appearing after an action, the block is `role="alert"` once; shown with a page it is
read in place, headed. The next step is a link or a button. A blocked control names the reason with `aria-describedby`.
No tooltip-only reason.

**Phone:** full width, under the control it explains.

**Parts:** the page templates' `forbidden` slot, `UiBanner` (title and text are enough for one reason),
`UiCollapsible`. **Missing:** `UiRefusalNotice`, not built until the reason codes are fixed: props
`reasons: readonly { code: RefusalCode; values: Readonly<Record<string, string>> }[]`, `contact?: { name, href? }`,
`busy?`, `text?` (templates per code, English and Ukrainian, an unknown code falls back to the general sentence);
events `ask: []`, `stepUp: []`.

**Server sends:** with the refusal (403) or on request `why`: `{ reasons: [{ code, values }], contact? }`. It is built by
the same evaluator that refused, and filtered to what the viewer may know.

## Open decisions

For the permissions model:

1. The closed list of reason codes and their values, and how much a refusal may name (other groups, contacts).
2. What a matrix cell can be: yes, no, own, places, until. Are roles seen on screens at all, or only groups? The screens
   assume **groups only**, with one-off exceptions on the person.
3. Is the matrix read-only in the first version (assumed: yes)?
4. How allowed actions reach the screen (assumed: `actions` per row from the server, never derived from a role name).

For the users library:

1. Is an invitation bound to an address, or an open single-use link? The screens carry both (`bindEmail`).
2. Is removal scheduled with an undo window (assumed: yes, pause at once, delete later)?
3. Which writes return an `undo` handle, and which need a fresh proof?
4. Who builds the sentences with names and counts: the server in the viewer's language (assumed) or the app from codes?

## Not designed

Sign-in, second factor and account settings (they exist), editing roles, organisation units, an audit view
(`UiAuditLog` exists), access requests with approval.
