let handler: (() => void) | null = null;

export function setBoostSetupReturn(next: (() => void) | null): void {
  handler = next;
}

export function runBoostSetupReturn(goBack: () => void): void {
  const current = handler;
  handler = null;
  if (current === null) {
    goBack();
    return;
  }
  current();
}
