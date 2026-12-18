export type KeyboardOverlapInput = {
  /** Top of the keyboard in window coordinates. `null` when the keyboard is hidden. */
  keyboardScreenY: number | null;
  viewHeight: number;
  viewPageY: number;
};

export type FocusedFieldScrollInput = {
  extraGap: number;
  fieldHeight: number;
  fieldPageY: number;
  viewportHeight: number;
  viewportPageY: number;
};

/**
 * How much of this host the keyboard covers. Measuring overlap, rather than always using the
 * keyboard height, stays correct when Android already resized the window and when the host
 * sits above a tab bar or home indicator.
 */
export function keyboardOverlapPadding(input: KeyboardOverlapInput): number {
  if (input.keyboardScreenY === null) {
    return 0;
  }

  const viewBottom = input.viewPageY + input.viewHeight;
  return Math.max(0, viewBottom - input.keyboardScreenY);
}

/**
 * How far a form scroller must move so the focused field sits inside the remaining viewport.
 * Positive values scroll content up. Negative values scroll content down.
 */
export function focusedFieldScrollDelta(input: FocusedFieldScrollInput): number {
  const fieldBottom = input.fieldPageY + input.fieldHeight;
  const viewportBottom = input.viewportPageY + input.viewportHeight;
  const visibleBottom = viewportBottom - input.extraGap;

  if (fieldBottom > visibleBottom) {
    return fieldBottom - visibleBottom;
  }

  if (input.fieldPageY < input.viewportPageY + input.extraGap) {
    return input.fieldPageY - (input.viewportPageY + input.extraGap);
  }

  return 0;
}
