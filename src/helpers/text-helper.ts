export function sanitizeText(text: string | undefined | null, collapseNewLines = false): string {
  if (!text) return '';
  let result = text.replace(/\t/g, ' ');
  if (collapseNewLines) {
    result = result.replace(/\n\s*\n/g, '\n');
  }
  return result;
}

/** The text without surrounding spaces, or `undefined` when nothing is left. */
export function trimmedText(value?: string | null): string | undefined {
  return value?.trim() || undefined;
}

/** The texts without surrounding spaces, empty ones and repetitions. */
export function uniqueTexts(values: ReadonlyArray<string | null | undefined>): string[] {
  return [...new Set(values.map(trimmedText).filter((value) => value !== undefined))];
}
