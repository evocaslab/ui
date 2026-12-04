/** What an account may do, for the access summary of `UiUserMenu`: group names (chips) and permission names (a disclosed list). The app decides what to pass. */
export interface UserAccess {
  groups?: readonly string[];
  permissions?: readonly string[];
}
