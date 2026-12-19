# Use cases

What a person does with an app built on this library, step by step, with the failure paths and the test that proves
each line. Who the actors are and why they need it: [user-stories.md](../user-stories.md). The library shows and checks;
the app owns the data and every server call, so "the app" in a flow is code the app writes.

Proof names the flow (`main`) or a failure step, as `file::test title`. A line without a test says `none yet`. A change
to a flow updates its use case here.

## UC-ui-1: End user saves a record through a form dialog

- Actor: app end user. Goal: a record created or changed without leaving the page.
- Main flow: 1. user opens the form and the first field has the focus; 2. user fills the fields; 3. user submits with
  the button or Ctrl+Enter; 4. the library hands one submit to the app, which saves and closes the dialog.
- Failure flows: 3a. a field is in error: focus goes to the first one, nothing is submitted; 3b. the form is busy or
  invalid: the submit is dropped; 4a. the app reports an error: it is shown as an alert in the dialog.
- Proof: `tests/formDialogs.test.ts::focuses the first field once it has opened` (main),
  `tests/formDialogs.test.ts::submits with Ctrl+Enter and the button, but not while busy or invalid` (main, 3b),
  `e2e/form-dialog-actions.spec.ts::plain Enter in a single-line field submits the form dialog` (main),
  `tests/formDialogs.test.ts::a submit with errors focuses the first field in error and emits no submit` (3a),
  `tests/formDialogs.test.ts::shows title, subtitle and the submit hint, and is axe clean at 375 px` (4a).

## UC-ui-2: End user leaves a changed form without losing work by accident

- Actor: app end user. Goal: leave or stay, with no edits lost unasked.
- Main flow: 1. user changes a field and the form says it has unsaved changes; 2. user presses Esc or Cancel, or follows
  a link; 3. the library asks whether to discard; 4. user keeps editing and nothing is lost, or discards and leaves.
- Failure flows: 2a. the tab is being closed: the browser warns; 2b. the form keeps a draft and the user left: the
  draft is restored later; 2c. the draft is older than 7 days, of another version or broken: it is dropped.
- Proof: `tests/formDialogs.test.ts::closes on Cancel, and with a guard asks first when the form changed (Esc included)`
  (main), `tests/guards.test.ts::blocks a route change while dirty, asks, and lets it go on after Discard` (main),
  `tests/guards.test.ts::stays on the page after 'Keep editing' and forgets the blocked change` (main),
  `tests/guards.test.ts::warns before the tab closes only while dirty` (2a),
  `tests/guards.test.ts::keeps a draft while dirty, restores it later, and drops it when saved` (2b),
  `tests/guards.test.ts::drops a draft older than 7 days when read` (2c),
  `tests/guards.test.ts::ignores a draft of another version or a broken one` (2c).

## UC-ui-3: End user runs a destructive action on one row and confirms it

- Actor: app end user. Goal: remove the intended item, and only that one.
- Main flow: 1. user opens the row's menu, named after the row; 2. user picks the destructive action, listed last; 3. the
  library asks to confirm and names the target; 4. user confirms and the app removes the item.
- Failure flows: 1a. user presses Escape in the menu: it closes and focus returns to its button; 3a. user declines:
  nothing is removed; 3b. the app's guard refuses to close: Cancel, Esc and a click outside leave the question open.
- Proof:
  `tests/listTable.test.ts::one menu per row named with the row; the destructive action is last, set apart and confirmed`
  (main, 3a), `tests/listTable.test.ts::Escape closes the menu and puts focus back on its button` (1a),
  `tests/confirmGuard.test.ts::keeps the dialog open on Cancel, Esc and a click outside when the guard returns false`
  (3b).

## UC-ui-4: End user signs in with a password and a second factor

- Actor: app end user. Goal: a signed-in session.
- Main flow: 1. user enters the identifier and password; 2. the card asks for the second factor, focus on its first
  field; 3. user enters the code; 4. the app signs the user in.
- Failure flows: 1a. user signs in with a passkey instead: the needed field is asked first; 1b. user cancels the passkey
  prompt: it says cancelled, not failed; 1c. the app refuses: its sentence is shown; 2a. no authenticator app at hand:
  user picks a recovery code or a key; 2b. the pending sign-in expired: the flow starts over; 2c. no second factor yet:
  user enrols an app or a key first, and sees the recovery codes after an app; 2d. the enrolment secret or registration
  fails: user tries again.
- Proof: `tests/signInFlow.test.ts::signs in with a password and a code, with the focus on each step's first field`
  (main), `tests/signInFlow.test.ts::asks for the needed field before a passkey, then signs in with it` (1a),
  `tests/signInFlow.test.ts::says a cancelled prompt was cancelled, not that something failed` (1b),
  `tests/signInFlow.test.ts::shows the app's sentence for a refusal, and no passkey button without passkey calls` (1c),
  `tests/signInFlow.test.ts::offers the other ways as a radio group and takes a recovery code or a key` (2a),
  `tests/signInFlow.test.ts::starts over when the pending sign-in has expired, and on Start again` (2b),
  `tests/signInFlow.test.ts::enrols an authenticator app, then shows the codes before done` (2c),
  `tests/signInFlow.test.ts::enrols a security key and offers only the kinds asked for` (2c),
  `tests/signInFlow.test.ts::UiTotpEnrol offers Try again when the secret cannot be fetched` (2d),
  `tests/signInFlow.test.ts::UiPasskeyEnrol shows a failure and registers on the next try` (2d).

## UC-ui-5: End user changes the password

- Actor: app end user. Goal: a new password in force.
- Main flow: 1. user types the current and the new password; 2. the form shows the rules and strength the app turned on;
  3. user presses Save or Enter; 4. the app changes it; 5. the form says Saved and clears the fields.
- Failure flows: 3a. a field is missing: the form says which, and does not call the app; 3b. user submits again while the
  app works: ignored; 4a. the app refuses: its message is shown and the fields are kept.
- Proof: `tests/changePasswordForm.test.ts::calls the app with both passwords, says Saved, clears the fields and emits changed`
  (main), `tests/changePasswordForm.test.ts::is keyboard ready: each field then its reveal button, Save last, and Save is what Enter submits`
  (main), `tests/newPassword.test.ts::lists rules with met / not met in text, links them to the field and reports validity`
  (main), ``tests/newPassword.test.ts::shows a strength meter with the level in text only when `meter` is set`` (main),
  `tests/changePasswordForm.test.ts::says what is missing instead of calling the app` (3a),
  `tests/changePasswordForm.test.ts::disables the button and ignores a second submit while the app works` (3b),
  `tests/changePasswordForm.test.ts::shows the app's message for a failure and keeps the fields` (4a).

## UC-ui-6: End user manages sign-in methods and signed-in devices

- Actor: app end user. Goal: only wanted keys and devices can reach the account.
- Main flow: 1. user opens the security panel and sees the sign-in methods and devices; 2. user adds a key, renames one
  or removes one; 3. user signs out another device, or all other devices; 4. before a sensitive change the app may ask
  for a fresh proof; 5. the app makes the change.
- Failure flows: 1a. a section has no data: it says so; 2a. the key prompt is waiting or cancelled: a status line says
  it; 2b. only one way in is left: Remove is disabled, with the reason in words; 4a. the proof is refused: the dialog
  stays open; 4b. user closes the proof dialog: the change is not made.
- Proof: `tests/credentials.test.ts::lists name, added and last used, and emits remove` (main),
  `tests/credentials.test.ts::renames with Enter, cancels with Esc and returns the focus to Rename` (main),
  `tests/credentials.test.ts::enrol: needs a name, emits it trimmed and clears it` (main),
  `tests/securityPanel.test.ts::the current device has no Sign out button; the others name the device` (main),
  `tests/securityPanel.test.ts::emits revoke-others from a Sign out all other devices button, only when another device is listed`
  (main), `tests/securityPanel.test.ts::bubbles the events of its parts` (main), `tests/signInFlow.test.ts::shares one dialog between waiting requests, keeps it open on a refusal and answers true`
  (main, 4a), `tests/securityPanel.test.ts::shows an empty state, not a blank card, for a section without data` (1a),
  `tests/credentials.test.ts::status writes waiting and cancelled under the button as a status line; a problem wins`
  (2a), `tests/credentials.test.ts::disables removing the last way in and says why in words` (2b),
  `tests/signInFlow.test.ts::answers false when closed, when unmounted and when there is nothing to prove with` (4b).

## UC-ui-7: End user sets the theme and language

- Actor: app end user. Goal: the app reads comfortably, the same way next time.
- Main flow: 1. the stored theme is applied before anything renders; 2. user picks light, dark or system; 3. user picks a
  preset or an accent colour; 4. user picks a language, by search and arrows; 5. on the next visit the theme choice is
  restored.
- Failure flows: 2a. system is chosen and the system theme changes: the app follows; 3a. the accent is hard to read: it
  is refused, with the reason and the nearest passing colour; 3b. user wants the original look: reset returns the brand
  default and forgets the choice.
- Proof: `tests/theme.test.ts::applies the stored preference before anything renders` (main),
  `tests/theme.test.ts::segmented: is a labelled radio group bound with v-model` (main),
  `tests/themePanel.test.ts::switches the preset, remembers it, emits it and keeps the mode` (main),
  `tests/languagePicker.test.ts::opens on the field, the arrows move into the list and back, Enter picks the first match, Escape closes`
  (main), `tests/themePanel.test.ts::restores the remembered choice on a new mount` (main),
  `tests/theme.test.ts::follows system changes while system, and only then` (2a),
  `tests/themePanel.test.ts::refuses a custom accent that fails AA, says why and offers the nearest passing colour` (3a),
  `tests/themePanel.test.ts::returns to the brand default, forgets the stored choice and says so` (3b).

## UC-ui-8: End user finds rows in a list

- Actor: app end user. Goal: the rows of interest on screen.
- Main flow: 1. user opens the list; 2. user searches or filters; 3. user sorts by a column; 4. user picks a page size or
  loads more rows; 5. the URL holds the view; 6. user removes a filter chip to widen the result.
- Failure flows: 1a. loading fails: the cause is named, with a retry; 1b. there is nothing yet: the page's add action is
  offered; 2a. nothing matches: the active filters are named and can be cleared; 4a. a hand-edited URL is wrong: the bad
  parts are dropped.
- Proof: `tests/listSearchIn.test.ts::Enter searches at once` (main),
  `tests/listViews.test.ts::filters through the toolbar and removes a chip` (main),
  `tests/listEngine.test.ts::cycles a sortable column: ascending, descending, default` (main),
  `tests/listEngine.test.ts::holds the query in the URL and goes back to page 1 when a filter changes` (main),
  `tests/listTable.test.ts::pages mode: the size choice is remembered per list and goes back to page 1` (main),
  `tests/listTable.test.ts::pages mode: a click on another page number shows that page` (main),
  `tests/listTable.test.ts::load more mode: the button grows the range, the count is announced, the mode is remembered`
  (main), `tests/listShareResetStates.test.ts::names the error's cause and retries through list.refresh` (1a),
  `tests/listShareResetStates.test.ts::offers the page's add action on an empty list and clear filters when filters emptied it`
  (1b, 2a), `tests/listViews.test.ts::names the active filters when nothing matches, and clears them` (2a),
  `tests/listEngine.test.ts::drops what a hand-edited URL got wrong` (4a).

## UC-ui-9: End user keeps, reuses and shares a view of a list

- Actor: app end user. Goal: get the same filtered view again, or give it to someone.
- Main flow: 1. user filters and sorts the list; 2. user saves the view under a name; 3. user applies it later, or
  renames, reorders and removes it in Manage views; 4. user copies a link to the exact view.
- Failure flows: 2a. the name is taken: the form stays and says why; 3a. a view was removed by mistake: undo, also after
  the dialog closed; 3b. it is another person's view: it cannot be renamed, removed or re-scoped; 3c. stored views are
  broken or storage is blocked: the list still works; 4a. the browser refuses to copy: the list says so.
- Proof: `tests/listViews.test.ts::saves, applies and removes a view, and hides a column` (main),
  `tests/manageViewsDialog.test.ts::reorders with buttons, keeps focus on the view and says where it went` (main),
  `tests/manageViewsDialog.test.ts::renames inline, moves the pin and returns focus` (main),
  `tests/listShareResetStates.test.ts::copies the URL of the exact view and says so` (main),
  `tests/manageViewsDialog.test.ts::keeps the form and says why when the name is taken` (2a),
  `tests/manageViewsDialog.test.ts::removes at once and undoes from inside the dialog` (3a),
  `tests/manageViewsDialog.test.ts::offers the undo again as a toast when the dialog closes` (3a),
  `tests/manageViewsDialog.test.ts::another user's view can only be moved, copied or made the default` (3b),
  `tests/listEngine.test.ts::ignores broken stored data and works without storage` (3c),
  `tests/listShareResetStates.test.ts::tells when the browser refuses to copy` (4a).

## UC-ui-10: End user changes rows: several at once, or one value in place

- Actor: app end user. Goal: rows updated without opening each one.
- Main flow: 1. user ticks rows, or a range with Shift; 2. user picks a bulk action; 3. the app runs it; 4. the list says
  how many were done; 5. user edits one value in its cell and saves with Enter; 6. user can undo when the app offers it.
- Failure flows: 1a. the filters change: the selection is cleared; 3a. some rows fail: each reason is listed and only the
  failed rows stay selected; 3b. the whole action fails: the cause is named; 5a. user presses Escape: nothing is saved;
  5b. the save fails: the editor stays open with the reason.
- Proof: `tests/listViews.test.ts::shift+click selects a range of rows and Escape clears the selection` (main),
  `tests/listViews.test.ts::offers all matching after the page is selected and hands the target to a bulk action` (main),
  `tests/listGroupEdit.test.ts::clears the selection after a clean run and offers Undo when the action has one` (main),
  `tests/listGroupEdit.test.ts::opens a text editor from the edit button, saves on Enter and returns focus to the button`
  (main), `tests/listEngine.test.ts::clears the selection when the filters change` (1a),
  `tests/listGroupEdit.test.ts::summarises done and failed rows with each reason, keeps only the failed rows selected, and passes axe`
  (3a), `tests/listGroupEdit.test.ts::disables the bulk buttons while the action runs and names a rejected run` (3b),
  `tests/listGroupEdit.test.ts::cancels on Escape without saving, keeps the selection, and focus goes back to the button`
  (5a), `tests/listGroupEdit.test.ts::keeps the editor open with an alert tied to the field when the save fails, and passes axe`
  (5b).

## UC-ui-11: End user exports the rows of a list

- Actor: app end user. Goal: the rows of the current view as a file or on the clipboard.
- Main flow: 1. user filters the list, and may tick rows; 2. user asks for a CSV export; 3. the dialog shows progress
  while the rows are fetched, or while the app's export job runs; 4. the file is downloaded, or a link to it is shown.
- Failure flows: 2a. user only wants to paste: the shown or ticked rows are copied; 3a. user cancels: nothing is
  downloaded, and Retry starts again; 3b. a page or the job fails: the failure is shown with Retry; 3c. over the server's
  limit: the user is asked to narrow the filters and nothing starts.
- Proof:
  `tests/listExport.test.ts::pages through the query frozen at the click, shows progress and downloads every row` (main),
  `tests/listExport.test.ts::exports only the ticked rows and stops paging once they are found` (main),
  `tests/listExport.test.ts::starts one job for a double click, polls 1 s, 2 s, 5 s, 10 s and ends on a download link with its expiry`
  (main), `tests/listExport.test.ts::copies the shown rows as tab-separated text and says so` (2a),
  `tests/listExport.test.ts::cancels between pages: no download, and Retry runs it again` (3a),
  `tests/listExport.test.ts::reports a failed page with Retry, keeping a technical message off the screen` (3b),
  `tests/listExport.test.ts::shows a failure's code and Retry starts a new job under a new key` (3b),
  `tests/listExport.test.ts::asks to narrow the filters over the server's limit and starts nothing` (3c).

## UC-ui-12: End user imports a file

- Actor: app end user. Goal: the file's rows in the app.
- Main flow: 1. user opens the import dialog and picks a file; 2. the app checks it without importing; 3. the dialog says
  no problems were found; 4. user starts the import; 5. the dialog closes.
- Failure flows: 2a. the check finds problems: they are listed by row, and Import stays off; 4a. the import fails: the
  reason is shown and the dialog stays open; 4b. user presses Cancel or Esc: the dialog closes.
- Proof: `tests/importDialog.test.ts::imports a clean file through the callback, closes and emits imported` (main),
  `tests/importDialog.test.ts::checks a picked file without importing and keeps Import off until the check is clean`
  (main, 2a), `tests/importDialog.test.ts::lists problems by row, capped with an and-N-more line, in a list` (2a),
  `tests/importDialog.test.ts::shows a failing import in an alert and stays open` (4a),
  `tests/importDialog.test.ts::closes with Cancel and with Esc when nothing is running` (4b).

## UC-ui-13: End user reports a problem after an error

- Actor: app end user. Goal: the maintainers learn what went wrong, with nothing sent that the user did not want.
- Main flow: 1. an error appears and stays until closed; 2. user chooses Report; 3. user says what happened and unticks
  details to leave out; 4. user sends; 5. the dialog shows the reference.
- Failure flows: 3a. no description: asked for one, nothing sent; 3b. a secret such as a password or token is in the
  text: it is redacted; 4a. sending fails: the dialog and the text are kept; 4b. the app has no send call: user copies
  the text or opens a pre-filled issue.
- Proof: `tests/errorSnack.test.ts::is an alert with the message, stays past any timeout, and is axe clean` (main),
  `tests/problemReport.test.ts::UiErrorSnack shows Report only when reportable and emits the message` (main),
  `tests/problemReport.test.ts::submits the report without an unticked field and shows the reference` (main),
  `tests/problemReport.test.ts::needs a description before it sends` (3a),
  `tests/problemReport.test.ts::redacts the user's text and the errors in the built report` (3b),
  `tests/problemReport.test.ts::keeps the dialog and the text when the send fails, with an alert` (4a),
  `tests/problemReport.test.ts::without submit offers Copy as text and the issue link, never a Send button` (4b).

## UC-ui-14: End user works by keyboard: commands and shortcuts

- Actor: app end user. Goal: reach a command or a row without the mouse.
- Main flow: 1. user presses Ctrl+K; 2. the palette opens with the focus in its search; 3. user types and picks a
  command; 4. it runs, and is offered under Recent next time; 5. in a list, user moves with j and k, opens with Enter and
  selects with x.
- Failure flows: 1a. a text field has the focus: `/` stays a typed character; 2a. user closes the palette: focus returns
  to where it was; 5a. user does not know the keys: `?` lists them; 5b. single-key shortcuts get in the way: they can be
  turned off.
- Proof: `tests/commandPalette.test.ts::opens on Ctrl+K anywhere, and on / only when no field has focus` (main, 1a),
  `tests/commandPalette.test.ts::puts focus in the search field once it has opened` (main),
  `tests/commandPalette.test.ts::puts the commands run last first under Recent, and remembers a run command` (main),
  `tests/listPhoneKeyboard.test.ts::j and k move the real focus from row to row (roving focus, rows out of the Tab order)`
  (main), `tests/listPhoneKeyboard.test.ts::Enter opens the focused row and x selects it` (main),
  `tests/commandPalette.test.ts::gives focus back to the opener once it closes` (2a),
  `tests/listPhoneKeyboard.test.ts::? opens the shortcut list as a labelled dialog; Escape closes it and focus returns`
  (5a), `tests/shortcutsSingleKeys.test.ts::the help dialog lists keys as kbd and its switch turns single keys off` (5b).

## UC-ui-15: End user moves around the app by the menu

- Actor: app end user. Goal: get to another page, on a wide or a narrow screen.
- Main flow: 1. user sees the menu with the current page marked; 2. user may collapse it to icons, which is remembered;
  3. on a narrow screen user opens it as a drawer; 4. user picks a page.
- Failure flows: 1a. an entry the user may not see is not shown; 1b. a keyboard user skips the menu with the skip link
  and moves inside it with the arrow keys; 3a. user presses Esc: the drawer closes and focus returns to its button.
- Proof: `tests/nav.test.ts::marks only the current entry with aria-current and says the badge label` (main),
  `tests/appShell.test.ts::collapses to the icon rail through the foot control only, and remembers it` (main),
  `tests/appShell.test.ts::opens with focus inside, closes on Esc and returns focus to the button` (main, 3a),
  `tests/nav.test.ts::emits navigate on a plain click only` (main), `tests/nav.test.ts::hides what the user may not see` (1a),
  `tests/appShell.test.ts::has the skip link first, a banner, a named menu with the nav, and a focusable main; no menu button`
  (1b), `tests/nav.test.ts::moves focus with the arrow keys` (1b).
