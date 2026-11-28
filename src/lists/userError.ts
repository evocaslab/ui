/**
 * Which error text a list may show to the user. A string, or an error carrying a `userMessage` string (for example a
 * `UserFacingError`), is text the app chose for the user; anything else (a fetch `TypeError`, a server stack line) is
 * technical: the list shows its generic message and the error goes to the console.
 */

/** An error whose `userMessage` the list shows as the cause; `message` stays technical and goes to the logs. */
export class UserFacingError extends Error {
  readonly userMessage: string;

  constructor(userMessage: string, options?: { cause?: unknown; message?: string }) {
    super(options?.message ?? userMessage, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = "UserFacingError";
    this.userMessage = userMessage;
  }
}

/** The user-facing cause of `error`, or "" when it has none (then the caller shows its generic text). */
export function userCause(error: unknown): string {
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null && "userMessage" in error && typeof error.userMessage === "string") {
    return error.userMessage;
  }
  return "";
}

/** Log a technical error that the screen does not show (nothing for a user-facing one or an empty value). */
export function logTechnical(error: unknown, where: string): void {
  if (error === null || error === undefined || userCause(error) !== "") return;
  console.error(`[ui] ${where}:`, error);
}
