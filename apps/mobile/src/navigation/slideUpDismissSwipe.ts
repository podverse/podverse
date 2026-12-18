/** Downward travel, in points, that dismisses on release even when the flick is slow. */
export const SLIDE_UP_DISMISS_DISTANCE = 96;

/** Downward speed, in points per second, that dismisses even when the drag is still short. */
export const SLIDE_UP_DISMISS_VELOCITY = 800;

/**
 * Downward motion is positive, matching a pan's `translationY` and `velocityY`.
 * A release that ends above the rest position returns the card to rest.
 */
export function shouldDismissSlideUpSwipe(input: {
  translationY: number;
  velocityY: number;
}): boolean {
  if (!Number.isFinite(input.translationY) || !Number.isFinite(input.velocityY)) {
    return false;
  }
  if (input.translationY < 0) {
    return false;
  }
  return (
    input.translationY >= SLIDE_UP_DISMISS_DISTANCE || input.velocityY >= SLIDE_UP_DISMISS_VELOCITY
  );
}

/**
 * A back or pop is paused so the card can slide off. Once the card is already leaving, that
 * same removal must run. Other actions are not this card's dismiss.
 */
export function shouldHoldSlideUpRemoval(actionType: string, alreadyLeaving: boolean): boolean {
  if (alreadyLeaving) {
    return false;
  }
  return actionType === 'GO_BACK' || actionType === 'POP';
}

/**
 * Finish a paused removal by replaying that action. A new back leaves the transparent native
 * screen in place on iOS, and it keeps taking taps after the card has slid away. A drag that
 * never paused an action still closes through the dismiss callback.
 */
export function completeHeldSlideUpRemoval<T>(
  heldAction: T | null
): { kind: 'dispatch'; action: T } | { kind: 'callback' } {
  if (heldAction !== null) {
    return { kind: 'dispatch', action: heldAction };
  }
  return { kind: 'callback' };
}

/** Finger offset the card copies while the finger is down. Non-finite and upward stay at rest. */
export function slideUpDismissDragOffset(translationY: number): number {
  if (!Number.isFinite(translationY) || translationY < 0) {
    return 0;
  }
  return translationY;
}

/**
 * The strip under the header dismisses only while its scroll view is at the top. A negative
 * offset is that edge bouncing, which is still the top. A non-finite offset is not the top.
 */
export function isSlideUpDismissStripArmed(offsetY: number): boolean {
  return Number.isFinite(offsetY) && offsetY <= 0;
}
