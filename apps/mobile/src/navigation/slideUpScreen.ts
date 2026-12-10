import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';

import { HEADER_BAR_HEIGHT } from '../components/screen/HeaderBar';

/**
 * Duration for every root slide-up / slide-down (full player, image viewer, V4V, Search,
 * notifications, and the mini↔full video surface reparent). One number so those motions cannot
 * drift apart. The card itself moves in `SlideUpDismissGesture` over this duration. Faster than
 * a UIKit cover (~350ms) so the cover feels immediate without snapping.
 */
export const ROOT_SLIDE_UP_ANIMATION_MS = 250;

/** Root route name for the Search card. Shared so the Search root header can dismiss that card. */
export const ROOT_SEARCH_ROUTE_NAME = 'Search';

/**
 * Slide-up root screens, including V4V and the v4 continue-migration screen. Every one of them
 * uses this presentation so a card opened above another stays in stack order.
 *
 * `containedTransparentModal` keeps the screen underneath mounted. The card moves in
 * `SlideUpDismissGesture`, and a fully open card is flush with the window because the screen
 * paints an opaque root. Native animation stays `none` so UIKit does not also run a cover at
 * its own duration. The native gesture stays off: a stack pop does not dismiss this modal, and
 * the header-band pan is the JS gesture.
 *
 * `presentation: 'modal'` is the iOS page sheet and leaves the previous screen peeking above a
 * detached card — do not use it here.
 *
 * V4V uses this base. Screens with a down-caret dismiss use
 * {@link buildRootSlideUpDismissOptions}.
 */
export const ROOT_SLIDE_UP_SCREEN_OPTIONS: NativeStackNavigationOptions = {
  animation: 'none',
  fullScreenGestureEnabled: false,
  gestureDirection: 'vertical',
  gestureEnabled: false,
  presentation: 'containedTransparentModal',
};

/**
 * Height of the band where a downward dismiss drag may begin: status inset plus the 44pt title
 * row. The header-band pan in `SlideUpDismissGesture` uses this on iOS and Android.
 */
export function slideUpDismissHeaderBandHeight(statusBarInset: number): number {
  return statusBarInset + HEADER_BAR_HEIGHT;
}

/**
 * Points directly under the header band that share its dismiss drag. The same height on every
 * down-caret card. On the full player this covers the space under the bar and the title block,
 * including an artist line.
 */
export const SLIDE_UP_DISMISS_STRIP_HEIGHT = 94;

/**
 * Down-caret slide-up screens. The native gesture stays off. `SlideUpDismissGesture` owns the
 * header band on iOS and Android, and the strip under that band. The distance is kept here so a
 * native gesture, if one is turned on, cannot start below the header band. The strip fails when
 * the finger moves up, so a scroll can still start there.
 */
export function buildRootSlideUpDismissOptions(
  statusBarInset: number
): NativeStackNavigationOptions {
  return {
    ...ROOT_SLIDE_UP_SCREEN_OPTIONS,
    fullScreenGestureEnabled: false,
    gestureEnabled: false,
    gestureResponseDistance: {
      bottom: slideUpDismissHeaderBandHeight(statusBarInset),
    },
  };
}
