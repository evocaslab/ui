/** The text file offered for download: a title, one code per line. */
export function recoveryCodesFile(codes: readonly string[], title: string): string {
  return `${title}\n\n${codes.join("\n")}\n`;
}
