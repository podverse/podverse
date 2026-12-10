import { NavigationContext } from '@react-navigation/native';
import type { PropsWithChildren } from 'react';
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

import { useReduceMotion } from '../hooks/useReduceMotion';
import type { ThemedStylesTheme } from '../theme/useThemedStyles';
import { useThemedStyles } from '../theme/useThemedStyles';
import {
  isSlideUpDismissStripArmed,
  shouldDismissSlideUpSwipe,
  slideUpDismissDragOffset,
} from './slideUpDismissSwipe';
import { ROOT_SLIDE_UP_ANIMATION_MS, slideUpDismissHeaderBandHeight } from './slideUpScreen';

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
   * Slide the card up from the bottom when it mounts, and slide it off before a stack pop.
   * Auth sheets leave this off: their Modal already slides, and this wrapper only tracks a drag.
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
 * stack card's enter and the leave for a back or caret pop. The auth Modal drives its own enter
 * and uses this only for the drag.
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
  const headerBandHeight = slideUpDismissHeaderBandHeight(insets.top);
  const translateY = useRef(
    new Animated.Value(animateIn ? Dimensions.get('window').height : 0)
  ).current;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const animateInRef = useRef(animateIn);
  animateInRef.current = animateIn;
  const holdOffsetRef = useRef(holdOffsetOnDismiss);
  holdOffsetRef.current = holdOffsetOnDismiss;
  const dismissingRef = useRef(false);
  const leavingRef = useRef(false);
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
    onDismissRef.current();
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
    Animated.spring(translateY, {
      toValue: 0,
      ...SLIDE_UP_DISMISS_SPRING_BACK,
    }).start();
  }, [translateY]);

  const playDismiss = useCallback(() => {
    if (leavingRef.current) {
      return;
    }
    leavingRef.current = true;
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
      if (finished) {
        finishDismiss();
        return;
      }
      if (!dismissingRef.current) {
        leavingRef.current = false;
      }
    });
  }, [finishDismiss, translateY]);

  useEffect(() => {
    if (!animateIn || leavingRef.current) {
      return;
    }
    if (reduceMotion) {
      translateY.setValue(0);
      return;
    }
    const height = Dimensions.get('window').height;
    translateY.setValue(height);
    const animation = Animated.timing(translateY, {
      duration: ROOT_SLIDE_UP_ANIMATION_MS,
      toValue: 0,
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      if (!leavingRef.current) {
        animation.stop();
      }
    };
  }, [animateIn, reduceMotion, translateY]);

  useEffect(() => {
    if (!animateIn || navigation === undefined) {
      return;
    }
    return navigation.addListener('beforeRemove', (event) => {
      if (leavingRef.current) {
        return;
      }
      const actionType = event.data.action.type;
      if (actionType !== 'GO_BACK' && actionType !== 'POP') {
        return;
      }
      event.preventDefault();
      playDismiss();
    });
  }, [animateIn, navigation, playDismiss]);

  const applyDrag = useCallback(
    (translationY: number) => {
      if (dismissingRef.current || leavingRef.current || reduceMotionRef.current) {
        return;
      }
      translateY.stopAnimation();
      translateY.setValue(slideUpDismissDragOffset(translationY));
    },
    [translateY]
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
    <Animated.View collapsable={false} style={[styles.root, { transform: [{ translateY }] }]}>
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
