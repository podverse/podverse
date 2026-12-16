import { NavigationContext } from '@react-navigation/native';
import type { ContextType, PropsWithChildren } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { Dimensions } from 'react-native';
import type { GestureType } from 'react-native-gesture-handler';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  OVERLAY_SHEET_TRAVEL,
  OVERLAY_TRANSITION_ENTER_MS,
} from '../components/overlay/overlayTransitions';
import { useReduceMotion } from '../hooks/useReduceMotion';
import type { ThemedStylesTheme } from '../theme/useThemedStyles';
import { useThemedStyles } from '../theme/useThemedStyles';
import {
  completeHeldSlideUpRemoval,
  isSlideUpDismissStripArmed,
  shouldDismissSlideUpSwipe,
  shouldHoldSlideUpRemoval,
  slideUpDismissDragOffset,
} from './slideUpDismissSwipe';
import {
  ROOT_SLIDE_UP_ANIMATION_MS,
  routeNameUnderSlideUpCard,
  slideUpDismissHeaderBandHeight,
  slideUpEnterMotion,
} from './slideUpScreen';

type SlideUpNavigation = NonNullable<ContextType<typeof NavigationContext>>;
type HeldRemovalAction = Extract<
  Parameters<SlideUpNavigation['dispatch']>[0],
  { readonly type: string }
>;

/** Matches the previous RN Animated spring (friction 8, tension 80) closely enough for a snap-back. */
const SLIDE_UP_DISMISS_SPRING_BACK = {
  damping: 18,
  stiffness: 180,
} as const;

/** Downward travel before a dismiss pan claims the touch. */
export const SLIDE_UP_DISMISS_ACTIVATE_OFFSET_Y = 10;
/** Upward travel that releases a strip drag so the body can scroll. */
export const SLIDE_UP_DISMISS_FAIL_OFFSET_Y = -12;
/** Sideways travel that lets the touch fall through to a horizontal control. */
export const SLIDE_UP_DISMISS_FAIL_OFFSET_X = 24;

export type SlideUpDismissDriver = {
  /** When false, a strip pan must not claim the touch. */
  active: boolean;
  drag: (translationY: number) => void;
  release: (translationY: number, velocityY: number) => void;
};

const SlideUpDismissDriverContext = createContext<SlideUpDismissDriver | null>(null);
const SlideUpCardDismissContext = createContext<(() => void) | null>(null);

/** Card translation for a strip pan. Null when this card does not expose one. */
export function useSlideUpDismissDriver(): SlideUpDismissDriver | null {
  return useContext(SlideUpDismissDriverContext);
}

export type SlideUpDismissScroll = {
  /** False once the body has scrolled away from the top. The strip reads this. */
  armed: boolean;
  gesture: GestureType;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
};

const SlideUpDismissScrollContext = createContext<SlideUpDismissScroll | null>(null);

/** Scroll binding for the strip. Null when the card is not a dismiss host. */
export function useSlideUpDismissScrollState(): SlideUpDismissScroll | null {
  return useContext(SlideUpDismissScrollContext);
}

/**
 * Gesture and scroll handler for the body under a dismiss card. Outside a card, the gesture is a
 * plain native scroll and the handler does nothing.
 */
export function useSlideUpDismissScroll(): SlideUpDismissScroll {
  const bound = useSlideUpDismissScrollState();
  const fallbackGesture = useMemo(() => Gesture.Native(), []);
  const onScroll = useCallback(() => {}, []);
  if (bound === null) {
    return { armed: true, gesture: fallbackGesture, onScroll };
  }
  return bound;
}

/**
 * Slides this card off, then runs `onDismiss`. Null outside {@link SlideUpDismissGesture}.
 * A drag that already translated the card uses the same function, so the caret and the drag
 * share one leave.
 */
export function useSlideUpCardDismiss(): (() => void) | null {
  return useContext(SlideUpCardDismissContext);
}

/**
 * Writes {@link useSlideUpCardDismiss} into `target` for a screen that renders the gesture
 * itself. The hook only sees the card inside this component.
 */
export function BindSlideUpCardDismiss({ target }: { target: { current: (() => void) | null } }) {
  const playDismiss = useSlideUpCardDismiss();
  useEffect(() => {
    target.current = playDismiss;
    return () => {
      target.current = null;
    };
  }, [playDismiss, target]);
  return null;
}

export type SlideUpDismissGestureProps = PropsWithChildren<{
  /**
   * Play this card's enter when it mounts, and its leave before a stack pop. Over the tab shell
   * the card slides the full window, opaque. Over another slide-up card it fades and rises a
   * short distance. Auth sheets leave this off: their Modal already slides, and this wrapper
   * only tracks a drag.
   */
  animateIn?: boolean;
  /** Header-band pan. When false, that pan is absent. The strip still uses `active`. */
  enabled: boolean;
  /**
   * When false, the strip stays inactive. The header pan stays on `enabled`.
   * Defaults to on.
   */
  active?: boolean;
  /**
   * Leave the card at its dragged offset after dismiss. Overlay sheets fade out on their own,
   * and resetting the offset would snap the sheet back first.
   */
  holdOffsetOnDismiss?: boolean;
  onDismiss: () => void;
}>;

/**
 * Moves a slide-up card on the Y axis. The header-band pan and the strip under it share one
 * translation. This view paints the screen background, so a wrapper outside it stays transparent
 * and the screen this card opened over shows through while the card moves. Card motion uses
 * Reanimated shared values so a re-render cannot put a native-driven card back off screen.
 * `animateIn` is the stack card's enter and the leave for a back or caret pop. A card over the
 * tab shell covers with a full-window slide. A card over another slide-up card fades in and
 * rises a short distance. A drag follows the finger, and the leave keeps moving the card off
 * the screen while that fade plays. The auth Modal drives its own enter and uses this only for
 * the drag.
 */
export function SlideUpDismissGesture({
  active = true,
  animateIn = false,
  children,
  enabled,
  holdOffsetOnDismiss = false,
  onDismiss,
}: SlideUpDismissGestureProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const styles = useThemedStyles(createStyles);
  const navigation = useContext(NavigationContext);
  const navigationRef = useRef(navigation);
  navigationRef.current = navigation;
  const headerBandHeight = slideUpDismissHeaderBandHeight(insets.top);
  const overlayMotion =
    animateIn && slideUpEnterMotion(routeNameUnderSlideUpCard(navigation)) === 'overlay';
  const initialTranslateY = animateIn
    ? overlayMotion
      ? OVERLAY_SHEET_TRAVEL
      : Dimensions.get('window').height
    : 0;
  const translateY = useSharedValue(initialTranslateY);
  const opacity = useSharedValue(overlayMotion ? 0 : 1);
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const animateInRef = useRef(animateIn);
  animateInRef.current = animateIn;
  const overlayMotionRef = useRef(overlayMotion);
  overlayMotionRef.current = overlayMotion;
  const holdOffsetRef = useRef(holdOffsetOnDismiss);
  holdOffsetRef.current = holdOffsetOnDismiss;
  const dismissingRef = useRef(false);
  const leavingRef = useRef(false);
  const heldRemovalRef = useRef<HeldRemovalAction | null>(null);
  /** True after the enter animation has been started once for this mount. */
  const enterStartedRef = useRef(false);
  const activeRef = useRef(active);
  activeRef.current = active;
  const [armed, setArmed] = useState(true);
  const scrollGesture = useMemo(() => Gesture.Native(), []);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = isSlideUpDismissStripArmed(event.nativeEvent.contentOffset.y);
    setArmed((current) => (current === next ? current : next));
  }, []);

  const scroll = useMemo<SlideUpDismissScroll>(
    () => ({
      armed,
      gesture: scrollGesture,
      onScroll,
    }),
    [armed, onScroll, scrollGesture]
  );

  const finishDismiss = useCallback(() => {
    if (dismissingRef.current) {
      return;
    }
    dismissingRef.current = true;
    const heldAction = heldRemovalRef.current;
    heldRemovalRef.current = null;
    const completion = completeHeldSlideUpRemoval(heldAction);
    if (completion.kind === 'dispatch') {
      // Replay the back that was paused for this slide. A second goBack leaves the
      // transparent native screen up, and it keeps taking taps after the card is gone.
      navigationRef.current?.dispatch(completion.action);
    } else {
      onDismissRef.current();
    }
    if (holdOffsetRef.current) {
      return;
    }
    // Auth Modal keeps this tree mounted under `visible={false}`; reset for the next open.
    // A stack card stays translated off until it unmounts, so the leave is not undone.
    if (!animateInRef.current) {
      translateY.value = 0;
      dismissingRef.current = false;
      leavingRef.current = false;
    }
  }, [translateY]);

  const clearLeaveIfAborted = useCallback(() => {
    if (!dismissingRef.current) {
      leavingRef.current = false;
      heldRemovalRef.current = null;
    }
  }, []);

  const springBack = useCallback(() => {
    cancelAnimation(translateY);
    translateY.value = withSpring(0, SLIDE_UP_DISMISS_SPRING_BACK);
  }, [translateY]);

  const playDismiss = useCallback(() => {
    if (leavingRef.current) {
      return;
    }
    leavingRef.current = true;
    cancelAnimation(translateY);
    cancelAnimation(opacity);
    if (overlayMotionRef.current) {
      if (reduceMotionRef.current) {
        finishDismiss();
        return;
      }
      const height = Dimensions.get('window').height;
      opacity.value = withTiming(0, { duration: ROOT_SLIDE_UP_ANIMATION_MS });
      translateY.value = withTiming(
        height,
        { duration: ROOT_SLIDE_UP_ANIMATION_MS },
        (finished) => {
          if (finished) {
            runOnJS(finishDismiss)();
            return;
          }
          runOnJS(clearLeaveIfAborted)();
        }
      );
      return;
    }
    if (reduceMotionRef.current) {
      finishDismiss();
      return;
    }
    const height = Dimensions.get('window').height;
    translateY.value = withTiming(height, { duration: ROOT_SLIDE_UP_ANIMATION_MS }, (finished) => {
      if (finished) {
        runOnJS(finishDismiss)();
        return;
      }
      runOnJS(clearLeaveIfAborted)();
    });
  }, [clearLeaveIfAborted, finishDismiss, opacity, translateY]);

  useEffect(() => {
    if (!animateIn || leavingRef.current) {
      return;
    }
    if (reduceMotion) {
      translateY.value = 0;
      opacity.value = 1;
      enterStartedRef.current = true;
      return;
    }
    if (enterStartedRef.current) {
      return;
    }
    enterStartedRef.current = true;
    if (overlayMotion) {
      translateY.value = OVERLAY_SHEET_TRAVEL;
      opacity.value = 0;
      opacity.value = withTiming(1, { duration: OVERLAY_TRANSITION_ENTER_MS });
      translateY.value = withTiming(0, { duration: OVERLAY_TRANSITION_ENTER_MS });
      return () => {
        if (!leavingRef.current) {
          cancelAnimation(translateY);
          cancelAnimation(opacity);
        }
      };
    }
    const height = Dimensions.get('window').height;
    translateY.value = height;
    opacity.value = 1;
    translateY.value = withTiming(0, { duration: ROOT_SLIDE_UP_ANIMATION_MS });
    return () => {
      if (!leavingRef.current) {
        cancelAnimation(translateY);
        cancelAnimation(opacity);
      }
    };
  }, [animateIn, opacity, overlayMotion, reduceMotion, translateY]);

  useEffect(() => {
    if (!animateIn || navigation === undefined) {
      return;
    }
    return navigation.addListener('beforeRemove', (event) => {
      if (event.defaultPrevented) {
        return;
      }
      if (!shouldHoldSlideUpRemoval(event.data.action.type, leavingRef.current)) {
        return;
      }
      event.preventDefault();
      heldRemovalRef.current = event.data.action;
      playDismiss();
    });
  }, [animateIn, navigation, playDismiss]);

  const applyDrag = useCallback(
    (translationY: number) => {
      if (dismissingRef.current || leavingRef.current || reduceMotionRef.current) {
        return;
      }
      cancelAnimation(translateY);
      cancelAnimation(opacity);
      opacity.value = 1;
      translateY.value = slideUpDismissDragOffset(translationY);
    },
    [opacity, translateY]
  );

  const releaseDrag = useCallback(
    (translationY: number, velocityY: number) => {
      if (dismissingRef.current || leavingRef.current) {
        return;
      }
      if (!shouldDismissSlideUpSwipe({ translationY, velocityY })) {
        if (!reduceMotionRef.current) {
          springBack();
        }
        return;
      }
      playDismiss();
    },
    [playDismiss, springBack]
  );

  const dragFromStrip = useCallback(
    (translationY: number) => {
      if (!activeRef.current) {
        return;
      }
      applyDrag(translationY);
    },
    [applyDrag]
  );

  const releaseFromStrip = useCallback(
    (translationY: number, velocityY: number) => {
      if (!activeRef.current) {
        return;
      }
      releaseDrag(translationY, velocityY);
    },
    [releaseDrag]
  );

  const pan = useMemo(() => {
    if (!enabled) {
      return Gesture.Pan().enabled(false);
    }

    return Gesture.Pan()
      .runOnJS(true)
      .maxPointers(1)
      .activeOffsetY(SLIDE_UP_DISMISS_ACTIVATE_OFFSET_Y)
      .failOffsetX([-SLIDE_UP_DISMISS_FAIL_OFFSET_X, SLIDE_UP_DISMISS_FAIL_OFFSET_X])
      .hitSlop({ height: headerBandHeight, top: 0 })
      .onUpdate((event) => {
        applyDrag(event.translationY);
      })
      .onEnd((event) => {
        releaseDrag(event.translationY, event.velocityY);
      });
  }, [applyDrag, enabled, headerBandHeight, releaseDrag]);

  const driver = useMemo<SlideUpDismissDriver>(
    () => ({
      active,
      drag: dragFromStrip,
      release: releaseFromStrip,
    }),
    [active, dragFromStrip, releaseFromStrip]
  );

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!enabled && !animateIn && !active) {
    return children;
  }

  const card = (
    <Animated.View collapsable={false} style={[styles.root, cardStyle]}>
      {children}
    </Animated.View>
  );

  const hosted = enabled ? <GestureDetector gesture={pan}>{card}</GestureDetector> : card;

  return (
    <SlideUpDismissDriverContext.Provider value={driver}>
      <SlideUpDismissScrollContext.Provider value={scroll}>
        <SlideUpCardDismissContext.Provider value={playDismiss}>
          {hosted}
        </SlideUpCardDismissContext.Provider>
      </SlideUpDismissScrollContext.Provider>
    </SlideUpDismissDriverContext.Provider>
  );
}

const createStyles = ({ styles: themeStyles }: ThemedStylesTheme) => ({
  root: {
    backgroundColor: themeStyles.screen.backgroundColor,
    flex: 1,
  },
});
