const memory = new Map<string, boolean>();

export const getItemCanShowBoostAction = (idText: string): boolean | null => {
  const cached = memory.get(idText);
  return cached === undefined ? null : cached;
};

export const rememberItemCanShowBoostAction = (
  idText: string,
  canShowBoostAction: boolean
): void => {
  const trimmed = idText.trim();
  if (trimmed.length === 0) {
    return;
  }
  memory.set(trimmed, canShowBoostAction);
};

/**
 * First-frame Boost header state. Unknown stays hidden until the item DTO arrives, so a
 * deep link cannot flash Boost on an episode that does not accept payment.
 */
export const resolveInitialItemCanShowBoostAction = (
  idText: string,
  previewCanShowBoostAction?: boolean
): boolean => {
  if (previewCanShowBoostAction !== undefined) {
    return previewCanShowBoostAction;
  }
  return getItemCanShowBoostAction(idText) === true;
};

export const resetItemBoostActionChromeForTests = (): void => {
  memory.clear();
};
