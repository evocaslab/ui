/** Remove whitespace from a typed or pasted one-time code (e.g. "123 456" -> "123456"). */
export function normalizeOtpCode(value: string): string {
  return value.replace(/\s+/gu, "");
}

/** True when the normalized one-time code is exactly six ASCII digits. */
export function isValidOtpCode(value: string): boolean {
  return /^\d{6}$/u.test(normalizeOtpCode(value));
}
