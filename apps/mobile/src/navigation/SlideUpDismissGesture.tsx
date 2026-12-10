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
import { Animated, Dimensions, StyleSheet } from 'react-native';
import type { GestureType } from 'react-native-gesture-handler';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReduceMotion } from '../hooks/useReduceMotion';
import {
  isSlideUpDismissStripArmed,
  shouldDismissSlideUpSwipe,
  slideUpDismissDragOffset,
} from './slideUpDismissSwipe';
import { clearSlideUpDismissPop, slideUpDismissHeaderBandHeight } from './slideUpScreen';

const SLIDE_UP_DISMISS_LEAVE_MS = 200;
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

/** Clears a strip pop's skipped stack animation when the card unmounts. */
export function useResetSlideUpDismissPop(routeName: string): void {
  useEffect(() => {
    return () => {
      clearSlideUpDismissPop(routeName);
    };
  }, [routeName]);
}

export type SlideUpDismissGestureProps = PropsWithChildren<{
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
 * Downward drag from the header band that follows the finger and dismisses past a distance or
 * velocity threshold. Used on Android for root slide-up cards (native-stack vertical pop is
 * iOS-only) and on both platforms for the auth Modal sheet and overlay sheets. The driver is
 * the same translation for the strip under the header.
 */
export function SlideUpDismissGesture({
  active = true,
  children,
  enabled,
  holdOffsetOnDismiss = false,
  onDismiss,
}: SlideUpDismissGestureProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const headerBandHeight = slideUpDismissHeaderBandHeight(insets.top);
  const translateY = useRef(new Animated.Value(0)).current;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const holdOffsetRef = useRef(holdOffsetOnDismiss);
  holdOffsetRef.current = holdOffsetOnDismiss;
  const dismissingRef = useRef(false);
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
    if (!holdOffsetRef.current) {
      translateY.setValue(0);
    }
    dismissingRef.current = false;
  }, [translateY]);

  const springBack = useCallback(() => {
    Animated.spring(translateY, {
      toValue: 0,
      ...SLIDE_UP_DISMISS_SPRING_BACK,
    }).start();
  }, [translateY]);

  const slideOffThenDismiss = useCallback(() => {
    const height = Dimensions.get('window').height;
    Animated.timing(translateY, {
      duration: SLIDE_UP_DISMISS_LEAVE_MS,
      toValue: height,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        finishDismiss();
      }
    });
  }, [finishDismiss, translateY]);

  const applyDrag = useCallback(
    (translationY: number) => {
      if (dismissingRef.current || reduceMotionRef.current) {
        return;
      }
      translateY.setValue(slideUpDismissDragOffset(translationY));
    },
    [translateY]
  );

  const releaseDrag = useCallback(
    (translationY: number, velocityY: number) => {
      if (dismissingRef.current) {
        return;
      }
      if (!shouldDismissSlideUpSwipe({ translationY, velocityY })) {
        if (!reduceMotionRef.current) {
          springBack();
        }
        return;
      }
      if (reduceMotionRef.current) {
        finishDismiss();
        return;
      }
      slideOffThenDismiss();
    },
    [finishDismiss, slideOffThenDismiss, springBack]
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

  const card = (
    <Animated.View collapsable={false} style={[styles.root, { transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );

  const hosted = enabled ? <GestureDetector gesture={pan}>{card}</GestureDetector> : card;

  return (
    <SlideUpDismissDriverContext.Provider value={driver}>
      <SlideUpDismissScrollContext.Provider value={scroll}>
        {hosted}
      </SlideUpDismissScrollContext.Provider>
    </SlideUpDismissDriverContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
