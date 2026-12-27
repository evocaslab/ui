# Four API changes: error texts, unknown options, button names, busy icons

Written 2026-12-26. Change 1 is a proposal; the additive forms of 2, 3 and 4 are built. Usage was counted in the source of six consumer apps on that
day (templates only, tests left out); the library is public, so other users are unknown. Three of the four changes have a
form that only adds; the first one changes what an `Error` shows, and that is its purpose.

## 1. Raw error messages on the screen (first)

**Today.** `UiListState` shows a cause only when the app wrote it for people: a string, or an error with a
`userMessage` (`UserFacingError`). Anything else gets a generic text and goes to `console.error`. Three other places
print `Error.message` as it is, so a reader can meet "Failed to fetch", in English, in a Ukrainian page:

| Place | What it prints |
| --- | --- |
| `UiLoadSection`, `error` as an `Error` | `error.message` |
| `UiImportDialog`, a failed check or import | `error.message`, else `importCheckFailed` |
| `UiSavedViewsMenu`, a failed save | `error.message`, or `String(error)` |

**Proposal.** One rule, the one `UiListState` has: `userCause(error)`, else a text of the library, and `logTechnical` for
the rest.

| Place | English | Ukrainian |
| --- | --- | --- |
| `UiLoadSection` (new `loadFailed`) | This part could not be loaded. | Не вдалося завантажити цю частину. |
| `UiImportDialog`, check (has `importCheckFailed`) | The file could not be checked. | Не вдалося перевірити файл. |
| `UiImportDialog`, import (new `importFailed`) | The rows could not be imported. | Не вдалося імпортувати рядки. |
| `UiSavedViewsMenu` (new list text `viewSaveFailed`) | The view could not be saved. | Не вдалося зберегти вигляд. |

The section's own `label` is not put in the text: apps write it as an action ("Load tiles") or as a name, and the
sentence would read wrong in one of the cases. A failed import now says "could not be checked"; that is a wrong text
today, whatever happens to the rest.

**Where the detail goes.** To `console.error` through `logTechnical`, as in `UiListState`. An app that collects recent
errors for `UiProblemReport` passes them there, where secrets are redacted and the person chooses what to send.
The `error` slot of `UiLoadSection` gets a second value, `error` (the original), beside `message`, for an app that wants
a "Details" disclosure. Never a detail in the alert itself.

**Who uses it.** `UiLoadSection`: one app, in one wrapper that already turns every error into a string.
`UiSavedViewsMenu`: one app. `UiImportDialog`: none of the six.

**What breaks.** Nothing in the counted `UiLoadSection` use, since strings pass unchanged. An app that throws
`new Error("Text for people")` sees the generic text instead.

**Moving over.** Throw `new UserFacingError("Text for people", { cause })`, or pass the string.

**Additive form.** None that is worth it: a `rawErrors` switch would keep the unsafe way as the default.
Release it as a minor version with a **Migration** line.

**A running retry.** With `error` and `pending` both set, Retry gives no sign that it works. Ignoring presses while
`pending` was tried and taken back: a test guarantees that Retry then still emits, and an app that leaves `pending` set
would get a dead button. Additive: a prop `retrying` (default `false`) that shows the busy text and ignores presses.

## 2. `UiSelectField`: a value that no option has

**Today.** The field is blank, as if nothing was chosen. The stored value is still there, and saving the form keeps it.

**Who uses it.** Four apps, 59 places: the widest reach of the four.

**Proposal.** While `options` is not empty and the value is neither `""` nor among them, show one more, disabled option:
"No longer available: {value}" / "Більше не доступно: {value}" (new text `selectMissing`). An empty `options` means
"still loading" and stays blank, so nothing flashes. The value is not changed and no event is emitted.

**What breaks.** Only a test that counts `<option>` elements with such a value, or an app that uses an unlisted value to
mean "nothing chosen"; that app should use `""` and `placeholder`. A code such as `usr_81` would become visible, so a
prop `missingLabel` lets the app give the words.

**Additive form, built.** The text comes without the value ("No longer available"), so no code shows by itself, and
`missingLabel` gives the app's own words. A `required` field with such a value still fails the browser's check, as the
blank field did.

## 3. `UiQuantityField`: which field "Increase" belongs to

**Today.** Every − and + is named "Decrease" and "Increase", so a list of buttons in a screen reader reads the same
two words for each field on a form.

**Who uses it.** One app, 8 places. Its tests find the buttons by `aria-label=Increase`.

**Proposal.** Keep `aria-label` and add `aria-labelledby` that points at the button itself and at the field's label:
the name becomes "Increase Flour (g)", and no new text or word order needs translating.

**What breaks.** Selectors by the attribute keep working. A test that asks for the exact accessible name
(`getByRole("button", { name: "Increase", exact: true })`) needs the field's name too.

**Additive form, built.** This is it. `UiTextField` got an `id` on its label, which nobody sees.

## 4. `UiIconButton`: work in progress

**Today.** An icon button that starts slow work looks idle; `disabled` is the only way to
stop a second press, and it drops the keyboard focus.

**Who uses it.** Two apps, 22 places.

**Proposal.** A prop `busy` (default `false`): the icon becomes the spinner of `UiActionButton`, the button gets
`aria-busy` and `aria-disabled`, ignores presses and keeps the focus. The name does not change.

**What breaks.** Nothing: without the prop the button is as it was.

## Order

1. Error texts (1): the only one where people see something wrong today.
2. Missing option (2) with the text that hides the code: widest reach.
3. Button names (3) and `busy` (4): small.
4. `retrying` (1): when an app asks for it.
