# People and access

Design, 2026-12-27, second version. Status: **proposal**. One part is built (`UiShownOnceLink`, its tests never run);
the rest waits for the server side.

The people and addresses below are invented.

## Version one

Six things: the [people list](#1-people-list), [inviting](#2-invite-a-person), [a person's own
rights](#3-a-persons-own-rights), the [refusal sentence](#4-why-was-i-refused), [linked
sign-ins](#5-linked-sign-ins) and [own sessions](#6-own-sessions). The rest is [later](#later).

Consumer apps build these screens themselves. The library draws rows, choices and sentences; it never holds a role
name, a permission name or a rule.

## Rules for all

- **The screen protects nothing.** The server checks every write again.
- **`actions` come with each row.** The screen offers only those, and never derives one from a role. An action may
  carry `blocked` with a reason: the control stays focusable, has `aria-disabled="true"`, and the reason is visible
  text tied by `aria-describedby`. No plain `disabled`.
- **A dangerous step says what will happen first.** When the confirm window opens, the web app asks for the `effects`:
  a code and values (`remove_effects`, `{ "courses": 2, "until": "2027-01-03" }`). The web app words them, with its own
  plural forms. `UiConfirmDialog`, `destructive`, focus on Cancel; busy until they arrive, and no confirm without them.
- **A way back is named, never assumed.** A removal is undone by an action on the row for 7 days. Other steps have their
  opposite action (restore, give again, link again). A toast reports the result; it is not the only way back.
- **A fresh proof** (`step_up_required`) opens `UiStepUpHost`, then the same request runs again. The server decides
  which writes ask; as a rule, what gives access, touches a sign-in or ends in deletion, not what takes access away.
- **Stale data:** a `conflict` answer reloads and says so.
- **Not found:** everybody who may not read a thing hears "not found" (the `gone` state). An administrator has "Explain
  for this person" ([screen 3](#3-a-persons-own-rights)).
- Nothing is optimistic: a control shows the stored value until the server confirms.

`UiPageList` and `UiPageDetail` with `status` cover loading, empty, error, forbidden and gone.

| State | English | Ukrainian |
| --- | --- | --- |
| loading | Loading | Завантаження |
| error | This page could not be loaded. / Try again | Не вдалося завантажити сторінку. / Спробувати ще |
| no right to the page | You do not have access to this page. | У вас немає доступу до цієї сторінки. |
| not found | This page was not found. | Такої сторінки немає. |
| conflict | This changed meanwhile. Check and try again. | Тим часом це змінилося. Перевірте й спробуйте ще раз. |
| write failed | Nothing was changed. Try again. | Нічого не змінено. Спробуйте ще раз. |

Keyboard and screen reader, everywhere: one `h1`; lists are named; a dialog returns focus to what opened it; after a row
goes, focus moves to the next row (`focusAfterRemove`), else to the list heading; results are `role="status"`, refusals
`role="alert"`. Phone (under 600 px): one column, 44 px targets, row actions fold into the `UiRowActions` menu with risky
ones apart, no sideways scrolling.

## 1. People list

**Task:** find a person and see or change their account here.

**Layout:** `UiPageList` "People" with "Invite a person"; search; columns Name (with "You"), Sign-in, Status. A row
opens the person ([screen 3](#3-a-persons-own-rights)). No role select or switch in the row.

| State | What shows |
| --- | --- |
| loading | list skeleton |
| empty | cannot happen: the viewer is in it |
| one | the row "You", "Only you so far." and "Invite a person" |
| many | paged and searchable; "Nobody found." with "Clear" |
| error | error state with "Try again" |
| refused | the reason as an alert above the list; the row keeps its value |
| no right | `forbidden`; no menu entry |

A person is active, paused or leaving. Somebody invited is not a person yet: they are a row in the waiting list of
screen 2.

| Key | English | Ukrainian |
| --- | --- | --- |
| title | People | Люди |
| only you | Only you so far. | Поки що тут лише ви. |
| no match | Nobody found. | Нікого не знайдено. |
| status | Active · Paused · Leaving on {date} | Доступ активний · Доступ призупинено · Буде видалено {date} |
| actions | Pause {name} · Restore {name} · Remove {name} · Cancel removal of {name} | Призупинити: {name} · Відновити: {name} · Видалити: {name} · Скасувати видалення: {name} |
| pause, confirm | Pause {name}? They will be signed out at once. You can restore access. | Призупинити: {name}? Вихід з усіх пристроїв відбудеться одразу. Доступ можна відновити. |
| remove, confirm | Remove {name}? Access ends now. The data is deleted on {date}; until then you can cancel this. | Видалити: {name}? Доступ зникне зараз. Дані буде стерто {date}; до того це можна скасувати. |
| last admin | {name} is the only administrator. Make someone else an administrator first. | {name}: єдиний адміністратор. Спочатку призначте ще когось. |
| removed | Removed. You can cancel this until {date}. | Видалено. Скасувати можна до {date}. |

"Cancel removal" stays an action on the row for the 7 days, so it is there after a reload and for another administrator.
Where an administrator may only take a person out of one company or family, the server sends that action and its effects.

**Keyboard and screen reader:** the list engine's. Actions are named with the person. Status is a word, not a colour.

**Phone:** rows become cards.

**Parts:** `UiPageList`, `UiListView`, `UiRowActions`, `UiConfirmDialog`, `UiStepUpHost`, toasts. **Missing:** nothing.

**Server sends:** a page of `{ id, version, name, signIn, isYou, status, statusDate?, actions: [{ key, blocked?: { code,
values } }] }`; `canInvite`; `effects` `{ code, values }` on request.

## 2. Invite a person

**Task:** let one new person in with a role.

**Layout:** `UiFormDialog`: "E-mail" (only in an app where the address is the sign-in name), "Role" (only those the
viewer may give), a place where the app has places, "Create invitation". The same dialog then shows `UiShownOnceLink` and
"Done". Under People, a second list "Waiting invitations" with "New link" and "Cancel invitation". A link works once, for
7 days; a new link replaces the old one.

**The address protects nothing: whoever has the link can join.** It only fixes the sign-in name of the new account.

| State | What shows |
| --- | --- |
| loading | the role field is busy; submit waits |
| empty (no role to give) | "You cannot give any access." and no submit |
| one role | chosen, still shown |
| many | a select |
| no invites waiting | the second list is not shown |
| error | alert in the dialog; typed values stay |
| refused | the server's reason in the alert or under its field |
| no right | "Invite a person" is not offered |

| Key | English | Ukrainian |
| --- | --- | --- |
| title | Invite a person | Запросити людину |
| fields | E-mail · Role | Електронна пошта · Роль |
| submit | Create invitation | Створити запрошення |
| link label | Invitation link | Посилання-запрошення |
| link note | Shown only now. Whoever has this link can join, once, until {date}. | Показується лише зараз. Хто має це посилання, може приєднатися: один раз, до {date}. |
| with an address | The new sign-in name will be {email}. | Ім'я для входу буде {email}. |
| waiting | Waiting invitations | Запрошення, що очікують |
| new link | New link | Нове посилання |
| cancel | Cancel the invitation? The link will stop working. | Скасувати запрошення? Посилання перестане працювати. |
| none to give | You cannot give any access. | Ви не можете надати жодного доступу. |

With an address, the note is both sentences.

**Keyboard and screen reader:** focus starts in the first field; Enter submits; after creation focus goes to the link,
which selects itself and is described by the note. After closing, "New link" is the way to get one again.

**Phone:** full-width dialog, stacked buttons.

**Parts:** `UiFormDialog`, `UiTextField`, `UiSelectField`, `UiShownOnceLink` (built), `UiListView`. **Missing:** nothing.

`UiShownOnceLink`: props `value`, `label`, `note`, `copyText?`; events `copied`, `failed`. The app words everything. It
also serves a password reset link.

**Server sends:** `bindEmail`; the roles and places the viewer may give; on create `{ link, expiresAt }`, once; the
waiting list `{ id, email?, gives, createdBy, expiresAt, actions }`.

## 3. A person's own rights

**Task:** see what one person may do, and give or take a right. Everybody can open their own ("My access").

**Layout:** `UiPageDetail`: name and status; a list "Rights", each a sentence ("Teacher in Algebra 1") with who gave it
and, only if it has one, "until {date}". "Give a right" (`UiFormDialog`: role, place, optional "Until") and "Take away"
per row. **A right has no end date by default**: "Until" starts empty.

| State | What shows |
| --- | --- |
| loading | skeleton |
| empty | "No rights yet." with "Give a right" if allowed |
| one / many | the list; rights that have ended are not listed |
| error / conflict | error state, or the conflict text and a reload |
| refused | the reason as an alert |
| no right | somebody else's page without the right to read it is "not found" |

| Key | English | Ukrainian |
| --- | --- | --- |
| title | Rights · My access | Права · Мої права |
| empty | No rights yet. | Прав ще немає. |
| row | {role} in {place} · given by {name} · until {date} | {role}: {place} · надано: {name} · до {date} |
| give | Give a right | Надати право |
| until | Until (optional) | До (необов'язково) |
| take | Take away {right} | Забрати право: {right} |
| take, confirm | Take "{right}" away from {name}? {effects} You can give it again. | Забрати право «{right}» ({name})? {effects} Його можна надати знову. |
| explain | Explain for this person | Пояснити для цієї людини |

**Explain for this person** (administrators): pick a thing and an action; the answer is the sentence of screen 4, in the
third person ("Taras Bondar has no right to edit this course."). It is how an administrator looks into somebody's "not
found".

The last administrator's admin right is `blocked` with the "last admin" text.

**Keyboard and screen reader:** each "Take away" is named with its right. **Phone:** one card per right.

**Parts:** `UiPageDetail`, `UiFormDialog`, `UiSelectField`, `UiDateField`, `UiConfirmDialog`. **Missing:** nothing.

**Server sends:** `{ person, rights: [{ id, role, place?, until?, givenBy, actions }], actions }`; the roles and places
the viewer may give; `effects` on request; for explain, the reasons of screen 4.

## 4. Why was I refused

**Task:** understand why an action is not allowed and what to do next.

**Layout:** where the refusal happens, never a page of its own: title, one or two sentences, one next step. In a dialog's
alert, under a blocked control, or in the `forbidden` slot. It is only for things the person may read; the others are
"not found".

| State | What shows |
| --- | --- |
| loading | the title and "Checking" |
| no reason sent, or it did not load | "You cannot do this. Ask an administrator." |
| one reason | the sentence and its next step |
| many | the closest way in first, the others under "Other reasons" (`UiCollapsible`) |

| Code | English | Ukrainian |
| --- | --- | --- |
| title | You cannot do this | Ця дія вам недоступна |
| `not_given` | You have no right to {action} here. | Ви не маєте права на цю дію: {action}. |
| `elsewhere` | You may {action} in {yours}, not in {this}. | Право «{action}» діє в «{yours}», але не в «{this}». |
| `expired` | Your access ended on {date}. | Ваш доступ закінчився {date}. |
| `paused` | Your access is paused. | Ваш доступ призупинено. |
| `narrow_token` | This key may do less than you may. | Цей ключ має менше прав, ніж ви. |
| `step_up` | Confirm it is you to continue. | Підтвердьте, що це ви, щоб продовжити. |
| unknown | You cannot do this. Ask an administrator. | Ця дія вам недоступна. Зверніться до адміністратора. |
| next step | Ask {name} for access. | Попросіть доступ: {name}. |

"{name}" is sent only when the person may know it.

**Keyboard and screen reader:** `role="alert"` when it appears after an action; read in place when it comes with the
page. A blocked control names the reason with `aria-describedby`; no tooltip-only reason. **Phone:** full width, under
the control.

**Parts:** `UiBanner`, `UiCollapsible`, the `forbidden` slot. **Missing:** `UiRefusalNotice`, not built until the codes
are fixed: props `reasons: readonly { code: RefusalCode; values: Readonly<Record<string, string>> }[]`,
`contact?: { name: string; href?: string }`, `busy?`, `text?` (templates per code; an unknown code reads the general
sentence); events `ask: []`, `stepUp: []`.

**Server sends:** with the refusal, `{ reasons: [{ code, values }], contact? }`, from the evaluator that refused.

## 5. Linked sign-ins

**Task:** see which outside sign-ins open this account, add one or remove one. Shown only in an app with a sign-in
provider; an app without one has no such section.

**Layout:** a `UiSettingsCard` "Linked sign-ins" on the account page: per row the provider's name, "Linked {date}", "Last
used {date}", "Unlink"; below, "Link a sign-in". Linking and unlinking ask for a fresh proof, with the second step where
the account has one.

After a change of password, and after an administrator's reset, the app shows this list and offers to unlink: a link
made by somebody else would otherwise stay.

| State | What shows |
| --- | --- |
| loading | skeleton in the card |
| empty | "No linked sign-ins." and "Link a sign-in" |
| one / many | rows |
| error | the reason and "Try again" |
| refused | an alert: already linked elsewhere, or the general text the server sends |
| last way in | "Unlink" is `blocked` |

| Key | English | Ukrainian |
| --- | --- | --- |
| title | Linked sign-ins | Прив'язані способи входу |
| empty | No linked sign-ins. | Прив'язаних способів входу немає. |
| link | Link a sign-in | Прив'язати спосіб входу |
| unlink | Unlink {provider} | Відв'язати: {provider} |
| unlink, confirm | Unlink {provider}? You will not be able to sign in with it. You can link it again. | Відв'язати: {provider}? Увійти так більше не вдасться. Його можна прив'язати знову. |
| last way in | This is your only way to sign in. Set a password first. | Це ваш єдиний спосіб входу. Спочатку задайте пароль. |
| after password | Check what else opens your account. | Перевірте, що ще відкриває ваш обліковий запис. |

**Keyboard and screen reader:** actions named with the provider. **Phone:** stacked rows.

**Parts:** `UiSettingsCard`, `UiRowActions`, `UiConfirmDialog`, `UiStepUpHost`. **Missing:** nothing.

**Server sends:** `{ id, provider, linkedAt, lastUsedAt?, actions }` (never the provider's subject id); `canLink`; where
linking starts.

## 6. Own sessions

**Task:** see where one is signed in and end what one does not recognise.

It exists: `UiSecurityPanel` with `sessions` (`UiSession`: `id`, `label`, `detail?`, `lastActive?`, `current?`),
`sessions-error`, and the events `revoke-session`, `revoke-others`, `retry-sessions`; texts, keyboard and phone layout
are the panel's. No fresh proof: it only takes access away. There is no undo; the device signs in again.
**Missing:** nothing.

**Server sends:** the live sessions, the current one marked.

## Later

| Left out | What brings it back |
| --- | --- |
| The "who may do what" table | an administrator who cannot answer "who can do this?" from the person pages |
| Groups | the same right given to many people, one by one, becomes a real chore in an app |
| Exceptions (a right with a required end and a reason) | groups: only next to them is a right to one person unusual |

When the table comes back it is a real `<table>` with row and column headers, read-only, one group at a time on a phone.

Not designed: sign-in, second factor and account settings (they exist), editing roles, organisation units, keys and
tokens, an audit view (`UiAuditLog` exists), access requests.

## Open

1. The closed list of refusal codes and their values.
2. The `effects` codes and values per action.
