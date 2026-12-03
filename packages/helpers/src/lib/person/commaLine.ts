/** One line of labels. Blank labels are left out. */
export function commaSeparatedLine(labels: readonly string[] | null | undefined): string {
  if (labels === null || labels === undefined) {
    return '';
  }
  const parts: string[] = [];
  for (const label of labels) {
    const trimmed = label.trim();
    if (trimmed !== '') {
      parts.push(trimmed);
    }
  }
  return parts.join(', ');
}
