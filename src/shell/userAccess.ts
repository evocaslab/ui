/** What the access summary of `UiUserMenu` shows: the user's groups and the permission names behind them. */
export interface UserAccess {
  groups?: readonly string[] | undefined;
  permissions?: readonly string[] | undefined;
}
