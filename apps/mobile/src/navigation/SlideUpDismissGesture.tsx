import type { PropsWithChildren } from 'react';
import { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import { Animated, Dimensions, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { shouldDismissSlideUpSwipe, slideUpDismissDragOffset } from './slideUpDismissSwipe';
import { slideUpDismissHeaderBandHeight } from './slideUpScreen';

const SLIDE_UP_DISMISS_LEAVE_MS = 200;
const SLIDE_UP_DISMISS_SPRING_BACK = {
  friction: 8,
  tension: 80,
  useNativeDriver: true,
} as const;

/** Downward travel before a dismiss pan claims the touch. */
export const SLIDE_UP_DISMISS_ACTIVATE_OFFSET_Y = 10;
/** Sideways travel that lets the touch fall through to a horizontal control. */
export const SLIDE_UP_DISMISS_FAIL_OFFSET_X = 24;

export type SlideUpDismissDriver = {
  /** When false, a descendant pan must not claim the touch. */
  active: boolean;
  drag: (translationY: number) => void;
  release: (translationY: number, velocityY: number) => void;
};

const SlideUpDismissDriverContext = createContext<SlideUpDismissDriver | null>(null);

/** Card translation for a descendant pan. Null when this card does not expose one. */
export function useSlideUpDismissDriver(): SlideUpDismissDriver | null {
  return useContext(SlideUpDismissDriverContext);
}

export type SlideUpDismissGestureProps = PropsWithChildren<{
  /** Header-band pan. When false, that pan is absent. */
  enabled: boolean;
  /**
   * Keep the translating wrapper mounted and let a descendant pan drive it. The header pan
   * stays on `enabled`.
   */
  childDriver?: boolean;
  /** When false, the descendant pan stays inactive. The wrapper stays mounted. */
  childDriverActive?: boolean;
  onDismiss: () => void;
}>;

/**
 * Downward drag from the header band that follows the finger and dismisses past a distance or
 * velocity threshold. Used on Android for root slide-up cards (native-stack vertical pop is
 * iOS-only) and on both platforms for the auth Modal sheet. `childDriver` is the same card
 * translation for a pan that starts lower on the card, such as the full player's title block.
 */
export function SlideUpDismissGesture({
  children,
  childDriver = false,
  childDriverActive = true,
  enabled,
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
  const dismissingRef = useRef(false);
  const childDriverActiveRef = useRef(childDriverActive);
  childDriverActiveRef.current = childDriverActive;

  const finishDismiss = useCallback(() => {
    if (dismissingRef.current) {
      return;
    }
    dismissingRef.current = true;
    onDismissRef.current();
    // Auth Modal keeps this tree mounted under `visible={false}`; reset for the next open.
    translateY.setValue(0);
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

  const dragFromChild = useCallback(
    (translationY: number) => {
      if (!childDriverActiveRef.current) {
        return;
      }
      applyDrag(translationY);
    },
    [applyDrag]
  );

  const releaseFromChild = useCallback(
    (translationY: number, velocityY: number) => {
      if (!childDriverActiveRef.current) {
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
      active: childDriverActive,
      drag: dragFromChild,
      release: releaseFromChild,
    }),
    [childDriverActive, dragFromChild, releaseFromChild]
  );

  if (!enabled && !childDriver) {
    return children;
  }

  const card = (
    <Animated.View collapsable={false} style={[styles.root, { transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );

  const hosted = enabled ? <GestureDetector gesture={pan}>{card}</GestureDetector> : card;

  if (!childDriver) {
    return hosted;
  }

  return (
    <SlideUpDismissDriverContext.Provider value={driver}>
      {hosted}
    </SlideUpDismissDriverContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
