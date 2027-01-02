import { inject, type InjectionKey } from "vue";

import { DEFAULT_WORKING, uiShellConfigKey as sharedKey } from "./shellConfig";

/** Every user-visible string of the app-shell components. `{n}` is filled in by the component (see `fmt`). */
export interface ShellText {
  busy: string;
  versionHeading: string;
  versionPage: string;
  versionServer: string;
  versionApi: string;
  versionBuild: string;
  versionDiffers: string;
  versionMatches: string;
  updateAvailable: string;
  updateVersion: string;
  reload: string;
  updateLater: string;
  whatsNew: string;
  whatsNewVersion: string;
  whatsNewDone: string;
  bannerDismiss: string;
  /** `UiStaleTabNotice`: the default message. */
  staleTabMessage: string;
  quantityIncrease: string;
  quantityDecrease: string;
  quantityInvalid: string;
  selectMissing: string;
  /** `UiNumberField`: what is wrong with the typed number (`{n}` is the limit). */
  numberWhole: string;
  numberDecimals: string;
  numberMin: string;
  numberMax: string;
  /** `UiMap`, `UiPointPicker` (`@evocaslab/ui/map`): the zoom buttons, the keys under the map, the chosen point. */
  mapZoomIn: string;
  mapZoomOut: string;
  mapKeys: string;
  mapPickKeys: string;
  mapNoPoint: string;
  mapPoint: string;
  /** `UiAddressSearch`: what the result list says. */
  searchLoading: string;
  searchEmpty: string;
  searchFailed: string;
  searchResults: string;
  searchResultsOne: string;
  /** `UiDateField` with `calendar`: the button that opens the month grid, and the dialog's name. */
  calendarOpen: string;
  calendarPrevMonth: string;
  calendarNextMonth: string;
  /** `UiDateTimeField` (split mode): the name of its time input, `{label}` is the field label. */
  dateTimeTimePart: string;
  /** `UiTimeField`: shown when the typed text is not a time and no `invalidText` is given. */
  timeInvalid: string;
  confirmTitle: string;
  confirm: string;
  cancel: string;
  toastRegion: string;
  toastClose: string;
  toastRepeated: string;
  toastInfo: string;
  toastSuccess: string;
  toastWarning: string;
  toastError: string;
  toastHistoryEmpty: string;
  toastHistoryClear: string;
  retry: string;
  home: string;
  notFoundTitle: string;
  notFoundText: string;
  offlineTitle: string;
  offlineText: string;
  errorTitle: string;
  errorText: string;
  forbiddenTitle: string;
  forbiddenText: string;
  offlineBanner: string;
  userMenu: string;
  userMenuUpdate: string;
  signOut: string;
  /** `UiUserMenu`: the access summary (`{n}` permissions, `|`-separated plural forms), the groups label and the Help rows. */
  userGroups: string;
  userPermissions: string;
  userShortcuts: string;
  userAbout: string;
  userReport: string;
  paletteTitle: string;
  palettePlaceholder: string;
  paletteEmpty: string;
  paletteResults: string;
  /** `useCommandPaletteKeys` and `builtinCommands`: the shortcut label, group headings, and command labels (`{page}`, `{name}`). */
  paletteOpen: string;
  paletteRecent: string;
  paletteGroupGeneral: string;
  paletteGroupGoTo: string;
  paletteGroupPreferences: string;
  paletteGroupHelp: string;
  paletteGoTo: string;
  paletteLanguage: string;
  paletteTheme: string;
  paletteUserPanel: string;
  shortcutsTitle: string;
  shortcutsEmpty: string;
  close: string;
  showPassword: string;
  hidePassword: string;
  copy: string;
  copied: string;
  copyFailed: string;
  opensInNewTab: string;
  /** `UiHelpHint`: the info button's name, "About {n}" with the filter, sort or field it describes; `help` without one. */
  helpAbout: string;
  /** `UiHelpHint` with a clip over 5 s: the name of its pause button, while playing and while paused. */
  helpPause: string;
  helpPlay: string;
  /** `UiContextActions`: the menu's name and the visible "more" button's name. */
  contextMenu: string;
  contextMore: string;
  /**
   * `UiClusterBadge`: the sentence for a count, `|`-separated plural forms (`one | other`, or `one | few | many` for
   * `uk` and `ru`), `{n}` is the count.
   */
  clusterBadge: string;
  /**
   * `UiNav`: what a closed group or parent adds to its name for the count inside, `|`-separated plural forms
   * (`{n}` is the full sum, not the capped one); `navRolledDot` when only a mark is inside; `navToggle` names the
   * button that opens a parent's children (`{n}` is the parent's label).
   */
  navRolledUp: string;
  navRolledDot: string;
  navToggle: string;
  help: string;
  /** `UiScreenGuide`: the show button, the Hide button and its name ("{n}" is the guide's title), the link text. */
  guideShow: string;
  guideHide: string;
  guideHideLabel: string;
  guideMore: string;
  /** `UiPageHelp`: the name of the top-bar help button. */
  pageHelp: string;
  /** `UiImportDialog`: the file field, the check and result lines (`{n}` counts rows or problems), the row label, the buttons. */
  importFile: string;
  importChecking: string;
  importClean: string;
  importProblems: string;
  importMore: string;
  importRow: string;
  importCheckFailed: string;
  importAction: string;
  copyCodes: string;
  downloadCodes: string;
  recoveryCodesList: string;
  refresh: string;
  autoRefresh: string;
  autoRefreshOff: string;
  working: string;
  statAttention: string;
  sparklineNoData: string;
  /** The note of `UiDashboard` when a saved layout names a widget the app does not have. */
  dashboardUnknown: string;
  dashboardEdit: string;
  dashboardSave: string;
  dashboardCancel: string;
  dashboardReset: string;
  dashboardMine: string;
  dashboardEarlier: string;
  dashboardLater: string;
  dashboardEarlierOf: string;
  dashboardLaterOf: string;
  dashboardSizeOf: string;
  dashboardSizeS: string;
  dashboardSizeM: string;
  dashboardSizeL: string;
  dashboardSizeFull: string;
  dashboardHide: string;
  dashboardHideOf: string;
  dashboardHidden: string;
  dashboardAdd: string;
  dashboardAddNew: string;
  dashboardPosition: string;
  dashboardSized: string;
  dashboardWasHidden: string;
  dashboardAdded: string;
  dashboardNewer: string;
  dashboardNotSaved: string;
  /** The menu of saved dashboards; `{n}` is a dashboard's name. */
  dashboardSaved: string;
  dashboardSavedList: string;
  dashboardStandard: string;
  dashboardSharedBy: string;
  dashboardIsDefault: string;
  dashboardSetDefault: string;
  dashboardDefaultMoved: string;
  dashboardRemove: string;
  dashboardConfirmRemove: string;
  dashboardRemoveYes: string;
  dashboardSaveAs: string;
  dashboardName: string;
  dashboardSubmit: string;
  dashboardReadOnly: string;
  /** The period bar; `{days}` is a date or a range, `{name}` the dashboard the address asks for. */
  dashboardPeriod: string;
  dashboardCompare: string;
  dashboardComparedWith: string;
  dashboardNoSuchName: string;
  pagerPageN: string;
  loadingLabel: string;
  pagerNav: string;
  pagerRows: string;
  pagerRowsOne: string;
  pagerPerPage: string;
  pagerPrev: string;
  pagerNext: string;
  pagerPage: string;
  /** `UiListPager` with `mode="more"`: the button and the count of rows on screen (`{n}`). */
  pagerLoadMore: string;
  pagerShown: string;
  pagerShownOne: string;
  selectionSelectPage: string;
  selectionDeselectPage: string;
  selectionSelectMatching: string;
  selectionClear: string;
  selectionCount: string;
  selectionCountMatching: string;
  selectionStale: string;
  serverOlder: string;
  /** `UiSignInFlow`: the first step. `signInNeedField` fills `{n}` with the field's label. */
  signInTitle: string;
  signInSubmit: string;
  signInIdentifier: string;
  signInNeedField: string;
  signInExpired: string;
  signInStartAgain: string;
  /** The password field of the first step; an app's `credMethodPassword` is used when this is not provided. */
  signInPassword: string;
  /** The second step's code field; an app's `totpCode` is used when this is not provided. */
  secondCode: string;
  secondTitle: string;
  secondIntro: string;
  secondSubmit: string;
  secondUsePasskey: string;
  secondRecoveryCode: string;
  enrolTitle: string;
  enrolIntro: string;
  enrolTotp: string;
  enrolPasskey: string;
  enrolSecurityKey: string;
  enrolBack: string;
  codesTitle: string;
  codesIntro: string;
  codesDone: string;
  totpIntro: string;
  totpQrAlt: string;
  totpSecret: string;
  totpCode: string;
  totpConfirm: string;
  totpReplaceTitle: string;
  totpReplaceIntro: string;
  totpReplaceConfirm: string;
  passwordRuleLength: string;
  passwordRuleDigit: string;
  passwordRuleMet: string;
  passwordRuleNotMet: string;
  passwordStrength: string;
  passwordStrengthLevels: string[];
  passwordRules: string;
  passwordRepeat: string;
  passwordMismatch: string;
  passwordGenerate: string;
  passwordGenerated: string;
  passwordWeakNote: string;
  passwordGeneratedLabel: string;
  passwordCopy: string;
  passwordCopied: string;
  /** `UiChangePasswordForm`: the card's title, the two field labels and what stops a submit. */
  changePasswordTitle: string;
  changePasswordCurrent: string;
  changePasswordNew: string;
  changePasswordNeedCurrent: string;
  changePasswordRules: string;
  autoRefreshMinute: string;
  autoRefreshTenMinutes: string;
  autoRefreshHour: string;
  /** "Updated {when}" next to the refresh button; `{when}` is a relative time ("5 minutes ago"). */
  refreshUpdated: string;
  colorLabel: string;
  colorPick: string;
  colorCustom: string;
  colorHex: string;
  colorNone: string;
  colorInvalid: string;
  /** `UiIconField` and `UiEntityFields`; `{n}` is the number of icons found. */
  iconLabel: string;
  iconTabPresets: string;
  iconTabEmoji: string;
  emojiCustom: string;
  emojiInvalid: string;
  iconSearch: string;
  iconNone: string;
  iconNoMatches: string;
  iconFound: string;
  entityName: string;
  entityDescription: string;
  entityPreview: string;
  /** Own picture in `UiIconField` and `UiTagsField`; `{n}` is the tag. */
  iconTabPicture: string;
  pictureCurrent: string;
  pictureRemove: string;
  tagsLabel: string;
  tagRemove: string;
  tagCreate: string;
  tagAdded: string;
  tagRemoved: string;
  aboutTitle: string;
  /** `UiAboutPanel`: the replay button, the copy button and the heading of the staff rows. */
  aboutReplay: string;
  aboutCopy: string;
  aboutStaff: string;
  /** `UiAboutPanel` changelog: heading, new-since label, folded older entries, empty state, build line ("build {n}" is `versionBuild`). */
  aboutChangelog: string;
  aboutChangelogNew: string;
  aboutChangelogOlder: string;
  aboutChangelogEmpty: string;
  /** `UiProblemReport` ("Report a problem") and the "Report" button of the error screens. */
  report: string;
  problemTitle: string;
  problemHappened: string;
  problemExpected: string;
  problemRequired: string;
  problemDetails: string;
  problemErrors: string;
  problemSend: string;
  problemSending: string;
  problemSent: string;
  /** "{n}" is the reference the app's `submit` returned. */
  problemReference: string;
  problemFailed: string;
  problemCopy: string;
  problemOpenIssue: string;
  problemCut: string;
  /** Names of the menu controls of `UiNavFooter` and `UiAppShell`. */
  navAbout: string;
  navCollapse: string;
  navExpand: string;
  navOpen: string;
  navClose: string;
  navMenu: string;
  navTabs: string;
  /** The menu mode chooser in the foot: its name (`{n}` is the current mode's name), the mode names and the pin. */
  navModeButton: string;
  navModeGroup: string;
  navModeFull: string;
  navModeFullDesc: string;
  navModeCompact: string;
  navModeCompactDesc: string;
  navModeHover: string;
  navModeHoverDesc: string;
  navModeHidden: string;
  navModeHiddenDesc: string;
  navPin: string;
  /** The side choice in the same chooser (`sides`): the group's name and the two sides as drawn. */
  navSideGroup: string;
  navSideLeft: string;
  navSideRight: string;
  /** The label of the `[` shortcut in the shortcuts help. */
  navModeShortcut: string;
  skipToContent: string;
  skipToMenu: string;
  shortcutsSingleKeys: string;
  searchOpen: string;
  detailsEmpty: string;
  submitHint: string;
  quadrantAdd: string;
  quadrantEmpty: string;
  quadrantCount: string;
  quadrantCountOne: string;
  quadrantMoveTo: string;
  quadrantDone: string;
  quadrantFocus: string;
  quadrantMoves: string;
  quadrantNewTitle: string;
  fileChoose: string;
  fileChooseMany: string;
  fileDropHint: string;
  fileDropHintMany: string;
  filePasteHint: string;
  fileDropActive: string;
  fileRemove: string;
  fileCancel: string;
  fileRetry: string;
  fileDismiss: string;
  fileAdded: string;
  /** Said when an upload is done; `{n}` is the file's name, or how many ended together. */
  fileUploaded: string;
  fileProgress: string;
  fileLimitSize: string;
  fileLimitCount: string;
  fileRejectType: string;
  fileRejectSize: string;
  fileRejectCount: string;
  fileRejectEmpty: string;
  fileRejectDuplicate: string;
  credList: string;
  credEmpty: string;
  credCreated: string;
  credLastUsed: string;
  credNeverUsed: string;
  credName: string;
  credNameHint: string;
  credRename: string;
  credRenameFor: string;
  credSave: string;
  credRemove: string;
  credRemoveFor: string;
  credLastWay: string;
  credMethodNotSet: string;
  credMethodSetUp: string;
  /** The state of a method that is set up with no date; `credMethodSetUp` is the button. */
  credMethodIsSetUp: string;
  fieldClear: string;
  /** The visible mark beside the label of a required field; `""` shows none. */
  fieldRequired: string;
  fieldChecked: string;
  fieldCount: string;
  fieldCountOf: string;
  comboboxEmpty: string;
  comboboxResultsOne: string;
  comboboxResults: string;
  credMethodSetUpFor: string;
  credAddSecond: string;
  credEnrol: string;
  credSignIn: string;
  secPanel: string;
  secFactorsTitle: string;
  secFactorsNote: string;
  secFactorsEmpty: string;
  secSessionsTitle: string;
  secSessionsNote: string;
  secSessionsEmpty: string;
  secSessionCurrent: string;
  secSessionActive: string;
  secSessionRevoke: string;
  secSessionRevokeFor: string;
  secRecoveryTitle: string;
  secRecoveryNote: string;
  secRecoveryEmpty: string;
  secRecoveryLeft: string;
  secRecoverySaved: string;
  secSessionsRevokeOthers: string;
  secRecoveryGenerate: string;
  secRecoveryNeedsFactor: string;
  credUnsupported: string;
  credInsecure: string;
  credRpMismatch: string;
  credWaiting: string;
  credCancelled: string;
  credStepTitle: string;
  credStepIntro: string;
  credStepMethod: string;
  credMethodPassword: string;
  credMethodTotp: string;
  credMethodPasskey: string;
  credStepPasskeyHint: string;
  credStepConfirm: string;
  credReadinessTitle: string;
  /** `UiSecondFactorBanner` (`{n}` is the day the grace period ends) and `UiSignInMethodSwitch`. */
  factorSoonTitle: string;
  factorSoonText: string;
  factorEnrol: string;
  factorNowTitle: string;
  factorNowText: string;
  factorMethod: string;
  factorPasskey: string;
  factorTotp: string;
  factorRecovery: string;
  /** `UiZoomBox`: the box's name when it has no title, its buttons and the level (`{n}` is the percent). */
  zoomLabel: string;
  zoomIn: string;
  zoomOut: string;
  zoomReset: string;
  zoomLevel: string;
  /** `UiSplit`: the separator's name, and its title that names the keys. */
  splitResize: string;
  splitResizeHint: string;
  /** `UiChartFrame`: the frame's name when it has no title, and its two buttons. */
  chartLabel: string;
  chartFit: string;
  chartResetZoom: string;
  /** `UiChart`: the plot's name (`{title}`), the table's, no rows at all, a missing value and an unfinished x. */
  chartPlot: string;
  chartTable: string;
  chartNone: string;
  chartNoData: string;
  chartUnfinished: string;
  /** What the chart plot's keys do, as the shortcut help lists them. */
  chartMovePoints: string;
  chartEndPoints: string;
  chartHidePoint: string;
  chartPan: string;
  /**
   * `UiAuditLog`: the log's name, its columns and filters, the details of a row, the button that loads older entries
   * and the line under the rows (`{n}` is the number of entries shown).
   */
  auditLabel: string;
  auditTime: string;
  auditActor: string;
  auditAction: string;
  auditEntity: string;
  auditEntityType: string;
  auditDetails: string;
  auditNoDetails: string;
  auditEmpty: string;
  auditLoadMore: string;
  auditLoadingMore: string;
  auditShown: string;
  auditEnd: string;
  auditOutcome: string;
  auditAddress: string;
  auditEntityId: string;
  auditExport: string;
  auditForbidden: string;
  auditStepUp: string;
  auditRetry: string;
}

// omma:ignore js-hardcoded-secret UI labels ("Show the password", "Secret"), not credentials
export const DEFAULT_SHELL_TEXT: ShellText = {
  busy: "Loading",
  versionHeading: "Versions",
  versionPage: "This page",
  versionServer: "Server",
  versionApi: "API",
  versionBuild: "build {n}",
  versionDiffers: "Differs from the server",
  versionMatches: "Matches the server",
  updateAvailable: "A new version is available.",
  updateVersion: "Version {n}",
  reload: "Reload",
  updateLater: "Later",
  whatsNew: "What's new",
  whatsNewVersion: "Version {n}",
  whatsNewDone: "Got it",
  bannerDismiss: "Dismiss",
  staleTabMessage: "This tab is out of date. Refresh to see the latest data.",
  quantityIncrease: "Increase",
  quantityDecrease: "Decrease",
  quantityInvalid: "Enter a number, for example 1.5",
  selectMissing: "No longer available",
  numberWhole: "Enter a whole number",
  numberDecimals: "No more than {n} decimal places",
  numberMin: "Must be {n} or more",
  numberMax: "Must be {n} or less",
  mapZoomIn: "Zoom in",
  mapZoomOut: "Zoom out",
  mapKeys: "Keyboard: arrows move the map, plus and minus zoom.",
  mapPickKeys: "Click or tap the map to set the point. Keyboard: arrows move the map, plus and minus zoom, Enter sets the point at the cross in the middle.",
  mapNoPoint: "No point set yet.",
  mapPoint: "Point set: {lat}, {lng}",
  searchLoading: "Searching…",
  searchEmpty: "Nothing found. Try other words.",
  searchFailed: "The search did not work.",
  searchResults: "{n} results",
  searchResultsOne: "{n} result",
  calendarOpen: "Choose a date",
  calendarPrevMonth: "Previous month",
  calendarNextMonth: "Next month",
  dateTimeTimePart: "{label} (time)",
  timeInvalid: "Enter a time such as 21:05",
  confirmTitle: "Are you sure?",
  confirm: "Confirm",
  cancel: "Cancel",
  toastRegion: "Notifications",
  toastClose: "Close notification: {n}",
  toastRepeated: "repeated {n} times",
  toastInfo: "Information",
  toastSuccess: "Success",
  toastWarning: "Warning",
  toastError: "Error",
  toastHistoryEmpty: "No notifications yet.",
  toastHistoryClear: "Clear",
  retry: "Try again",
  home: "Go to the home page",
  notFoundTitle: "Page not found",
  notFoundText: "The page does not exist or has moved.",
  offlineTitle: "You are offline",
  offlineText: "Check the connection and try again.",
  errorTitle: "Something went wrong",
  errorText: "The page could not be shown. Try again in a moment.",
  forbiddenTitle: "No access",
  forbiddenText: "Your account is not allowed to open this page.",
  offlineBanner: "You are offline. Changes cannot be saved until the connection is back.",
  userMenu: "Account menu",
  userMenuUpdate: "Update available",
  signOut: "Sign out",
  userGroups: "Groups",
  userPermissions: "{n} permission | {n} permissions",
  userShortcuts: "Keyboard shortcuts",
  userAbout: "About and version",
  userReport: "Report a problem",
  paletteTitle: "Command palette",
  palettePlaceholder: "Type a command",
  paletteEmpty: "No match yet. Try another word.",
  paletteResults: "{n} commands",
  paletteOpen: "Open the command palette",
  paletteRecent: "Recent",
  paletteGroupGeneral: "General",
  paletteGroupGoTo: "Go to",
  paletteGroupPreferences: "Preferences",
  paletteGroupHelp: "Help",
  paletteGoTo: "Go to {page}",
  paletteLanguage: "Language: {name}",
  paletteTheme: "Theme: {name}",
  paletteUserPanel: "Open the user panel",
  shortcutsTitle: "Keyboard shortcuts",
  shortcutsEmpty: "No shortcuts are registered.",
  shortcutsSingleKeys: "Single-key shortcuts",
  close: "Close",
  showPassword: "Show the password",
  hidePassword: "Hide the password",
  copy: "Copy {n}",
  copied: "Copied",
  copyFailed: "Could not copy. Select the text and copy it by hand.",
  opensInNewTab: "(opens in a new tab)",
  helpAbout: "About {n}",
  helpPause: "Pause the clip",
  helpPlay: "Play the clip",
  contextMenu: "Actions",
  contextMore: "More actions",
  clusterBadge: "{n} item in this group | {n} items in this group",
  navRolledUp: "{n} new inside | {n} new inside",
  navRolledDot: "something new inside",
  navToggle: "Sub-pages of {n}",
  help: "Help",
  guideShow: "Show the guide",
  guideHide: "Hide",
  guideHideLabel: "Hide the guide: {n}",
  guideMore: "Read the full guide",
  pageHelp: "Help for this page",
  importFile: "File",
  importChecking: "Checking the file. Nothing is imported yet.",
  importClean: "No problems found in {n} rows. Nothing is imported until you press Import.",
  importProblems: "{n} problem found. Nothing was imported. | {n} problems found. Nothing was imported.",
  importMore: "and {n} more",
  importRow: "Row {n}",
  importCheckFailed: "The file could not be checked.",
  importAction: "Import",
  copyCodes: "Copy the codes",
  downloadCodes: "Download the codes",
  recoveryCodesList: "Recovery codes",
  refresh: "Refresh",
  autoRefresh: "Auto-refresh",
  autoRefreshOff: "Off",
  working: DEFAULT_WORKING,
  statAttention: "Needs attention",
  sparklineNoData: "no data",
  dashboardUnknown: "Some saved widgets are not available.",
  dashboardEdit: "Edit dashboard",
  dashboardSave: "Save",
  dashboardCancel: "Cancel",
  dashboardReset: "Reset to default",
  dashboardMine: "My dashboard",
  dashboardEarlier: "Earlier",
  dashboardLater: "Later",
  dashboardEarlierOf: "Move {name} earlier",
  dashboardLaterOf: "Move {name} later",
  dashboardSizeOf: "Size of {name}",
  dashboardSizeS: "Small",
  dashboardSizeM: "Medium",
  dashboardSizeL: "Large",
  dashboardSizeFull: "Full width",
  dashboardHide: "Hide",
  dashboardHideOf: "Hide {name}",
  dashboardHidden: "Hidden widgets",
  dashboardAdd: "Add {name}",
  dashboardAddNew: "Add {name} (new)",
  dashboardPosition: "{name}, position {n} of {count}",
  dashboardSized: "{name}, {size}",
  dashboardWasHidden: "{name} hidden",
  dashboardAdded: "{name} added",
  dashboardNewer: "This dashboard was saved by a newer version. It cannot be changed here.",
  dashboardNotSaved: "The dashboard could not be saved or read.",
  dashboardSaved: "Saved dashboards",
  dashboardSavedList: "Open a saved dashboard",
  dashboardStandard: "Standard dashboard",
  dashboardSharedBy: "Shared by {owner}",
  dashboardIsDefault: "Default dashboard",
  dashboardSetDefault: "Set {n} as default",
  dashboardDefaultMoved: "{from} was the default dashboard; {to} is now the default",
  dashboardRemove: "Remove dashboard {n}",
  dashboardConfirmRemove: "Remove dashboard {n}?",
  dashboardRemoveYes: "Remove",
  dashboardSaveAs: "Save as",
  dashboardName: "Dashboard name",
  dashboardSubmit: "Save dashboard",
  dashboardReadOnly: "{n} is shared by {owner} and read-only. Save under another name.",
  dashboardPeriod: "Period",
  dashboardCompare: "Compare with the previous period",
  dashboardComparedWith: "compared with {days}",
  dashboardNoSuchName: "No saved dashboard is named {name}. The default one is shown.",
  pagerPageN: "Page {n}",
  loadingLabel: "Loading: {label}",
  pagerNav: "Pages",
  pagerRows: "{n} rows",
  pagerRowsOne: "{n} row",
  pagerPerPage: "Rows per page",
  pagerPrev: "Previous page",
  pagerNext: "Next page",
  pagerPage: "Page {page} of {pages}",
  pagerLoadMore: "Load more",
  pagerShown: "{n} rows shown",
  pagerShownOne: "{n} row shown",
  selectionSelectPage: "Select the rows on this page",
  selectionDeselectPage: "Deselect the rows on this page",
  selectionSelectMatching: "Select all {n} matching",
  selectionClear: "Clear the selection",
  selectionCount: "{n} selected",
  selectionCountMatching: "All {n} matching selected",
  selectionStale: "This selection was made under other filters than the ones shown now.",
  serverOlder: "The server is older than this page expects (server API {server}, page API {page}). Ask for a server update.",
  signInTitle: "Sign in",
  signInSubmit: "Sign in",
  signInIdentifier: "Email",
  signInNeedField: "Fill in “{n}” first.",
  signInExpired: "The sign-in took too long. Sign in again.",
  signInStartAgain: "Start again",
  signInPassword: "Password",
  secondCode: "6-digit code",
  secondTitle: "Second step",
  secondIntro: "Confirm it is you with your second factor.",
  secondSubmit: "Continue",
  secondUsePasskey: "Use a passkey or security key",
  secondRecoveryCode: "Recovery code",
  enrolTitle: "Set up a second factor",
  enrolIntro: "Your account needs a second factor before you go on. Choose one.",
  enrolTotp: "Authenticator app",
  enrolPasskey: "Passkey",
  enrolSecurityKey: "Security key",
  enrolBack: "Choose another way",
  codesTitle: "Save your recovery codes",
  codesIntro: "Each code works once. They are shown only now.",
  codesDone: "I saved the codes",
  totpIntro: "Scan the code with your authenticator app, or type the secret into it, then enter the 6-digit code it shows.",
  totpQrAlt: "QR code for your authenticator app",
  totpSecret: "Secret",
  totpCode: "6-digit code",
  totpConfirm: "Confirm",
  totpReplaceTitle: "Replace authenticator app",
  totpReplaceIntro: "Your current authenticator app keeps working until you confirm a code from the new one.",
  totpReplaceConfirm: "Replace",
  passwordRuleLength: "At least {n} characters",
  passwordRuleDigit: "At least one digit",
  passwordRuleMet: "met",
  passwordRuleNotMet: "not met",
  passwordStrength: "Strength",
  passwordStrengthLevels: ["very weak", "weak", "fair", "good", "strong"],
  passwordRules: "The password must have:",
  passwordRepeat: "Repeat the password",
  passwordMismatch: "The passwords do not match.",
  passwordGenerate: "Generate a password",
  passwordGenerated: "A password was generated and filled into both fields.",
  passwordWeakNote: "This password is common or contains the account name.",
  passwordGeneratedLabel: "Generated password",
  passwordCopy: "Copy the password",
  passwordCopied: "The password was copied.",
  changePasswordTitle: "Change the password",
  changePasswordCurrent: "Current password",
  changePasswordNew: "New password",
  changePasswordNeedCurrent: "Enter your current password.",
  changePasswordRules: "The new password does not meet the rules above, or the two do not match.",
  autoRefreshMinute: "Every minute",
  autoRefreshTenMinutes: "Every 10 minutes",
  autoRefreshHour: "Every hour",
  refreshUpdated: "Updated {when}",
  colorLabel: "Colour",
  colorPick: "Colour {n}",
  colorCustom: "Any colour",
  colorHex: "Hex code, like #3D5A80",
  colorNone: "No colour",
  colorInvalid: "Enter a colour like #3D5A80.",
  iconLabel: "Icon",
  iconTabPresets: "Icons",
  iconTabEmoji: "Emoji",
  emojiCustom: "Another emoji",
  emojiInvalid: "Enter one emoji.",
  iconSearch: "Search icons",
  iconNone: "No icon",
  iconNoMatches: "No icons match",
  iconFound: "Icons found: {n}",
  entityName: "Name",
  entityDescription: "Description",
  entityPreview: "Preview:",
  iconTabPicture: "Own picture",
  pictureCurrent: "Current picture",
  pictureRemove: "Remove picture",
  tagsLabel: "Tags",
  tagRemove: "Remove tag {n}",
  tagCreate: "Create “{n}”",
  tagAdded: "Added {n}",
  tagRemoved: "Removed {n}",
  aboutTitle: "About",
  aboutReplay: "Replay the logo animation",
  aboutCopy: "Copy diagnostic info",
  aboutStaff: "Details for staff",
  aboutChangelog: "What changed",
  aboutChangelogNew: "New since you last looked",
  aboutChangelogOlder: "Earlier versions",
  aboutChangelogEmpty: "No changes are listed for this app yet.",
  report: "Report",
  problemTitle: "Report a problem",
  problemHappened: "What happened?",
  problemExpected: "What did you expect?",
  problemRequired: "Describe what happened.",
  problemDetails: "Information sent with the report",
  problemErrors: "Recent errors",
  problemSend: "Send report",
  problemSending: "Sending the report",
  problemSent: "Thank you, the report was sent.",
  problemReference: "Reference: {n}",
  problemFailed: "The report could not be sent. Try again, or copy it as text.",
  problemCopy: "Copy as text",
  problemOpenIssue: "Open a new issue",
  problemCut: "The text was cut to fit the link. Copy it as text to keep all of it.",
  navAbout: "About",
  navCollapse: "Collapse the menu",
  navExpand: "Expand the menu",
  navOpen: "Open the menu",
  navClose: "Close the menu",
  navMenu: "Menu",
  navTabs: "Sections",
  navModeButton: "Menu: {n}",
  navModeGroup: "Menu mode",
  navModeFull: "Full",
  navModeFullDesc: "Always visible",
  navModeCompact: "Compact",
  navModeCompactDesc: "Icons only",
  navModeHover: "Hover",
  navModeHoverDesc: "Expands on hover",
  navModeHidden: "Hidden",
  navModeHiddenDesc: "Opens from menu button",
  navPin: "Pin the menu open",
  navSideGroup: "Menu side",
  navSideLeft: "Left",
  navSideRight: "Right",
  navModeShortcut: "Switch between the last two menu modes",
  skipToContent: "Skip to content",
  skipToMenu: "Skip to menu",
  searchOpen: "Search",
  detailsEmpty: "Not set",
  submitHint: "Enter or Ctrl+Enter to {n}",
  quadrantAdd: "Add task",
  quadrantEmpty: "All clear here.",
  quadrantCount: "{n} tasks",
  quadrantCountOne: "{n} task",
  quadrantMoveTo: "Move to {n}",
  quadrantDone: "Done: {n}",
  quadrantFocus: "Do this first",
  quadrantMoves: "Move {n}",
  quadrantNewTitle: "New task in {n}",
  fileChoose: "Choose a file",
  fileChooseMany: "Choose files",
  fileDropHint: "or drop it here",
  fileDropHintMany: "or drop them here",
  filePasteHint: "paste with Ctrl+V",
  fileDropActive: "Drop to add",
  fileRemove: "Remove {n}",
  fileCancel: "Cancel {n}",
  fileRetry: "Retry {n}",
  fileDismiss: "Dismiss",
  fileAdded: "Added {n}",
  fileUploaded: "Uploaded {n}",
  fileProgress: "{n}: {m}%",
  fileLimitSize: "Up to {n} each",
  fileLimitCount: "at most {n} files",
  fileRejectType: "{n}: this kind of file is not allowed",
  fileRejectSize: "{n}: larger than {m}",
  fileRejectCount: "{n}: no room, at most {m} files",
  fileRejectEmpty: "{n}: the file is empty",
  fileRejectDuplicate: "{n}: already added",
  credList: "Passkeys",
  credEmpty: "Ready for your first passkey.",
  credCreated: "Added {n}",
  credLastUsed: "last used {n}",
  credNeverUsed: "never used",
  credName: "Name",
  credNameHint: "A name you will recognise, like “Work laptop”.",
  credRename: "Rename",
  credRenameFor: "Rename {n}",
  credSave: "Save",
  credRemove: "Remove",
  credRemoveFor: "Remove {n}",
  credLastWay: "This is your only way to sign in. Add a password or another passkey before you remove it.",
  credMethodNotSet: "Not set up",
  credMethodSetUp: "Set up",
  credMethodIsSetUp: "Set up",
  fieldClear: "Clear {n}",
  fieldRequired: "required",
  fieldChecked: "Checked",
  fieldCount: "{n} characters",
  fieldCountOf: "{n} of {max} characters",
  comboboxEmpty: "No matches.",
  comboboxResultsOne: "{n} choice",
  comboboxResults: "{n} choices",
  credMethodSetUpFor: "Set up {n}",
  credAddSecond: "You have one passkey. Add a second one so losing a device does not lock you out.",
  credEnrol: "Add a passkey",
  credSignIn: "Sign in with a passkey",
  secPanel: "Account security",
  secFactorsTitle: "Ways to sign in",
  secFactorsNote: "Passkeys and an authenticator app protect your account.",
  secFactorsEmpty: "No sign-in factors yet. Add a passkey or set up an authenticator app.",
  secSessionsTitle: "Signed-in devices",
  secSessionsNote: "Sign out any device you do not recognise.",
  secSessionsEmpty: "No other signed-in devices.",
  secSessionCurrent: "This device",
  secSessionActive: "last active {n}",
  secSessionRevoke: "Sign out",
  secSessionRevokeFor: "Sign out {n}",
  secRecoveryTitle: "Recovery codes",
  secRecoveryNote: "One-time codes for when you lose your other ways to sign in.",
  secRecoveryEmpty: "You have no recovery codes yet.",
  secRecoveryLeft: "Unused recovery codes: {n}",
  secRecoverySaved: "I saved the codes",
  secSessionsRevokeOthers: "Sign out all other devices",
  secRecoveryGenerate: "Generate new codes",
  secRecoveryNeedsFactor: "Add a way to sign in before you make recovery codes.",
  credUnsupported: "This browser cannot use passkeys. Use a current browser, or sign in another way.",
  credInsecure: "Passkeys work only on a secure (https) address. Open the app through its https address.",
  credRpMismatch: "Passkeys for this app belong to {n}. Open the app at that address to use them.",
  credWaiting: "Waiting for your passkey or security key. Follow the prompt from your browser.",
  credCancelled: "Cancelled or timed out. Try again when you are ready.",
  credStepTitle: "Confirm it is you",
  credStepIntro: "This change needs a fresh proof. Choose how to confirm.",
  credStepMethod: "How to confirm",
  credMethodPassword: "Password",
  credMethodTotp: "Authenticator code",
  credMethodPasskey: "Passkey",
  credStepPasskeyHint: "Your browser will ask for your passkey or security key.",
  credStepConfirm: "Confirm",
  credReadinessTitle: "Not ready yet",
  factorSoonTitle: "Add a second factor",
  factorSoonText: "Your account needs a second factor. Add one by {n}; after that day only the account page opens until you do.",
  factorEnrol: "Add a second factor",
  factorNowTitle: "A second factor is required",
  factorNowText: "Only the account page opens until you add a second factor.",
  factorMethod: "Sign in with",
  factorPasskey: "Security key",
  factorTotp: "Authenticator app",
  factorRecovery: "Recovery code",
  zoomLabel: "Diagram",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  zoomReset: "Reset zoom",
  zoomLevel: "{n} %",
  splitResize: "Resize the panes",
  splitResizeHint: "Drag, or use the arrow keys; Delete goes back to the default size",
  chartLabel: "Chart",
  chartFit: "Fit to screen",
  chartResetZoom: "Reset zoom",
  chartPlot: "{title}. Arrow keys move between points.",
  chartTable: "Data table",
  chartNone: "No data to show.",
  chartNoData: "no data",
  chartUnfinished: "not finished",
  chartMovePoints: "Move between points",
  chartEndPoints: "First or last point",
  chartHidePoint: "Hide the point",
  chartPan: "Pan while zoomed",
  auditLabel: "Activity log",
  auditTime: "Time",
  auditActor: "Who",
  auditAction: "Action",
  auditEntity: "Item",
  auditEntityType: "Item type",
  auditDetails: "Details",
  auditNoDetails: "No details recorded.",
  auditEmpty: "Nothing recorded yet.",
  auditLoadMore: "Load older entries",
  auditLoadingMore: "Loading older entries",
  auditShown: "{n} entries shown",
  auditEnd: "{n} entries shown, no older ones",
  auditOutcome: "Outcome",
  auditAddress: "Address",
  auditEntityId: "Item ID",
  auditExport: "Export CSV",
  auditForbidden: "You do not have access to this log.",
  auditStepUp: "Confirm it is you to see this log.",
  auditRetry: "Try again",
};

export interface ShellConfig {
  text?: Partial<ShellText>;
  /** Dev only: `console.warn` once for each text the app has not translated (a non-English app sets it). */
  warnMissing?: boolean;
}

/** `app.provide(uiShellConfigKey, { text: { reload: "Оновити" } })` translates every app-shell component. */
export const uiShellConfigKey: InjectionKey<ShellConfig> = sharedKey;

/** Keys split off an older, shared one: an app that provides only the older key keeps its wording. */
const SPLIT_FROM: ReadonlyMap<string | symbol, keyof ShellText> = new Map<keyof ShellText, keyof ShellText>([
  ["signInPassword", "credMethodPassword"],
  ["secondCode", "totpCode"],
  ["credMethodIsSetUp", "credMethodSetUp"],
]);

/** The app's own text for `key`, if any. */
function providedText(config: ShellConfig, key: string | symbol): unknown {
  const provided: Partial<Record<string | symbol, unknown>> = config.text ?? {};
  const older = SPLIT_FROM.get(key);
  return provided[key] ?? (older === undefined ? undefined : provided[older]);
}

/** The `ShellText` keys that `config` does not translate: a test in a non-English app asserts this list is empty. */
export function missingShellText(config: ShellConfig, keys?: readonly (keyof ShellText)[]): (keyof ShellText)[] {
  const wanted = keys ?? (Object.keys(DEFAULT_SHELL_TEXT) as (keyof ShellText)[]);
  return wanted.filter((key) => providedText(config, key) === undefined);
}

const warned = new Set<string>();

/**
 * The provided texts over the English defaults. Each text is read from the provided config when it is used, not copied at
 * setup: provide a reactive config (`reactive({ text })`, then assign `config.text = other`) and every mounted component
 * re-renders in the new language, with no `:key` and no lost state.
 */
export function useShellText(): ShellText {
  const config = inject(uiShellConfigKey, {});
  if (config.warnMissing === true && import.meta.env.DEV) {
    for (const key of missingShellText(config)) {
      if (!warned.has(key)) {
        warned.add(key);
        console.warn(`[ui] shell text "${key}" is not translated; the English default is shown`);
      }
    }
  }
  return new Proxy({ ...DEFAULT_SHELL_TEXT }, {
    get(defaults, key) {
      return providedText(config, key) ?? Reflect.get(defaults, key);
    },
  });
}

/** Forget which missing texts were already warned about (tests). */
export function resetShellTextWarnings(): void {
  warned.clear();
}
