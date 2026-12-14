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
import { Animated, Dimensions } from 'react-native';
import type { GestureType } from 'react-native-gesture-handler';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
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

const SLIDE_UP_DISMISS_SPRING_BACK = {
  friction: 8,
  tension: 80,
  useNativeDriver: true,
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
 * and the screen this card opened over shows through while the card moves. `animateIn` is the
 * stack card's enter and the leave for a back or caret pop. A card over the tab shell covers
 * with a full-window slide. A card over another slide-up card fades in and rises a short
 * distance. A drag follows the finger, and the leave keeps moving the card off the screen
 * while that fade plays. The auth Modal drives its own enter and uses this
 * only for the drag.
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
  const translateY = useRef(
    new Animated.Value(
      animateIn ? (overlayMotion ? OVERLAY_SHEET_TRAVEL : Dimensions.get('window').height) : 0
    )
  ).current;
  const opacity = useRef(new Animated.Value(overlayMotion ? 0 : 1)).current;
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
  const enterAnimationRef = useRef<Animated.CompositeAnimation | null>(null);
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
      translateY.setValue(0);
      dismissingRef.current = false;
      leavingRef.current = false;
    }
  }, [translateY]);

  const springBack = useCallback(() => {
    const animation = Animated.spring(translateY, {
      toValue: 0,
      ...SLIDE_UP_DISMISS_SPRING_BACK,
    });
    enterAnimationRef.current = animation;
    animation.start(() => {
      if (enterAnimationRef.current === animation) {
        enterAnimationRef.current = null;
      }
    });
  }, [translateY]);

  const playDismiss = useCallback(() => {
    if (leavingRef.current) {
      return;
    }
    leavingRef.current = true;
    const settle = (finished: boolean) => {
      if (finished) {
        finishDismiss();
        return;
      }
      if (!dismissingRef.current) {
        leavingRef.current = false;
        heldRemovalRef.current = null;
      }
    };
    enterAnimationRef.current?.stop();
    enterAnimationRef.current = null;
    if (overlayMotionRef.current) {
      // Travel the full window with the fade so a drag keeps moving off the screen.
      translateY.stopAnimation();
      opacity.stopAnimation();
      if (reduceMotionRef.current) {
        finishDismiss();
        return;
      }
      const height = Dimensions.get('window').height;
      Animated.parallel([
        Animated.timing(opacity, {
          duration: ROOT_SLIDE_UP_ANIMATION_MS,
          toValue: 0,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          duration: ROOT_SLIDE_UP_ANIMATION_MS,
          toValue: height,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        settle(finished);
      });
      return;
    }
    translateY.stopAnimation();
    if (reduceMotionRef.current) {
      finishDismiss();
      return;
    }
    const height = Dimensions.get('window').height;
    Animated.timing(translateY, {
      duration: ROOT_SLIDE_UP_ANIMATION_MS,
      toValue: height,
      useNativeDriver: true,
    }).start(({ finished }) => {
      settle(finished);
    });
  }, [finishDismiss, opacity, translateY]);

  useEffect(() => {
    if (!animateIn || leavingRef.current) {
      return;
    }
    if (reduceMotion) {
      translateY.setValue(0);
      opacity.setValue(1);
      return;
    }
    if (overlayMotion) {
      translateY.setValue(OVERLAY_SHEET_TRAVEL);
      opacity.setValue(0);
      const animation = Animated.parallel([
        Animated.timing(opacity, {
          duration: OVERLAY_TRANSITION_ENTER_MS,
          toValue: 1,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          duration: OVERLAY_TRANSITION_ENTER_MS,
          toValue: 0,
          useNativeDriver: true,
        }),
      ]);
      enterAnimationRef.current = animation;
      animation.start(() => {
        if (enterAnimationRef.current === animation) {
          enterAnimationRef.current = null;
        }
      });
      return () => {
        if (enterAnimationRef.current === animation) {
          enterAnimationRef.current = null;
        }
        if (!leavingRef.current) {
          animation.stop();
        }
      };
    }
    const height = Dimensions.get('window').height;
    translateY.setValue(height);
    opacity.setValue(1);
    const animation = Animated.timing(translateY, {
      duration: ROOT_SLIDE_UP_ANIMATION_MS,
      toValue: 0,
      useNativeDriver: true,
    });
    enterAnimationRef.current = animation;
    animation.start(() => {
      if (enterAnimationRef.current === animation) {
        enterAnimationRef.current = null;
      }
    });
    return () => {
      if (enterAnimationRef.current === animation) {
        enterAnimationRef.current = null;
      }
      if (!leavingRef.current) {
        animation.stop();
      }
    };
  }, [animateIn, opacity, overlayMotion, reduceMotion, translateY]);

  useEffect(() => {
    if (!animateIn || navigation === undefined) {
      return;
    }
    return navigation.addListener('beforeRemove', (event) => {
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
      if (enterAnimationRef.current !== null) {
        enterAnimationRef.current.stop();
        enterAnimationRef.current = null;
        opacity.setValue(1);
      }
      translateY.stopAnimation();
      translateY.setValue(slideUpDismissDragOffset(translationY));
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

  if (!enabled && !animateIn && !active) {
    return children;
  }

  const card = (
    <Animated.View
      collapsable={false}
      style={[styles.root, { opacity, transform: [{ translateY }] }]}
    >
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
