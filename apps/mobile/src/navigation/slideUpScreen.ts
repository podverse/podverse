import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { Platform } from 'react-native';

import { HEADER_BAR_HEIGHT } from '../components/screen/HeaderBar';

/**
 * Duration for every root slide-up / slide-down (full player, image viewer, V4V, Search,
 * notifications, and the mini↔full video surface reparent). One number so those motions cannot
 * drift apart. Faster than the native-stack default (~350ms) so the cover feels immediate
 * without snapping.
 */
export const ROOT_SLIDE_UP_ANIMATION_MS = 250;

/** Root route name for the Search card. Shared so the Search root header can dismiss that card. */
export const ROOT_SEARCH_ROUTE_NAME = 'Search';

/**
 * Slide-up root screens. A card that enters from the bottom covers the window flush like a tab
 * screen. `presentation: 'modal'` is the iOS page sheet and leaves the previous screen peeking
 * above a detached card — do not use it here.
 *
 * V4V uses this base. Screens with a down-caret dismiss use
 * {@link buildRootSlideUpDismissOptions}.
 */
export const ROOT_SLIDE_UP_SCREEN_OPTIONS: NativeStackNavigationOptions = {
  animation: 'slide_from_bottom',
  animationDuration: ROOT_SLIDE_UP_ANIMATION_MS,
  fullScreenGestureEnabled: false,
  gestureDirection: 'vertical',
  gestureEnabled: true,
  presentation: 'card',
};

/**
 * Height of the band where a downward dismiss drag may begin: status inset plus the 44pt title
 * row. Shared by the iOS `gestureResponseDistance` and the Android / auth pan helper.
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

const slideUpDismissPopRoutes = new Set<string>();

/** The next pop of this route skips the stack slide. A strip drag has already moved the card. */
export function markSlideUpDismissPop(routeName: string): void {
  slideUpDismissPopRoutes.add(routeName);
}

/** The next open of this route uses the slide-up animation. */
export function clearSlideUpDismissPop(routeName: string): void {
  slideUpDismissPopRoutes.delete(routeName);
}

/**
 * On iOS, mark the route and clear the stack animation before `goBack`. Android keeps the stack
 * animation. The chevron dismiss does not call this.
 */
export function beginSlideUpDismissPop(
  routeName: string,
  setOptions: (options: NativeStackNavigationOptions) => void
): void {
  if (Platform.OS !== 'ios') {
    return;
  }
  markSlideUpDismissPop(routeName);
  setOptions({
    animation: 'none',
    animationDuration: 0,
  });
}

/** Options for one down-caret route, with the stack slide removed while a strip pop is in flight. */
export function withSlideUpDismissPop(
  routeName: string,
  base: NativeStackNavigationOptions
): NativeStackNavigationOptions {
  if (!slideUpDismissPopRoutes.has(routeName)) {
    return base;
  }
  return {
    ...base,
    animation: 'none',
    animationDuration: 0,
  };
}

/**
 * Down-caret slide-up screens. iOS needs `fullScreenGestureEnabled` for a vertical pop; the
 * response distance keeps recognition in the header band. The strip under that band is a
 * separate pan that fails when the finger moves up, so a scroll can still start there. Android
 * ignores these native options — those screens use {@link SlideUpDismissGesture}.
 */
export function buildRootSlideUpDismissOptions(
  statusBarInset: number
): NativeStackNavigationOptions {
  return {
    ...ROOT_SLIDE_UP_SCREEN_OPTIONS,
    animationMatchesGesture: true,
    fullScreenGestureEnabled: true,
    gestureResponseDistance: {
      bottom: slideUpDismissHeaderBandHeight(statusBarInset),
    },
  };
}
