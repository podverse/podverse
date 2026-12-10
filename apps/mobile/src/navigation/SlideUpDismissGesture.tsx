import { NavigationContext } from '@react-navigation/native';
import type { PropsWithChildren } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { shouldDismissSlideUpSwipe, slideUpDismissDragOffset } from './slideUpDismissSwipe';
import { ROOT_SLIDE_UP_ANIMATION_MS, slideUpDismissHeaderBandHeight } from './slideUpScreen';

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
const SlideUpCardDismissContext = createContext<(() => void) | null>(null);

/** Card translation for a descendant pan. Null when this card does not expose one. */
export function useSlideUpDismissDriver(): SlideUpDismissDriver | null {
  return useContext(SlideUpDismissDriverContext);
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
 * Moves a slide-up card on the Y axis. The header-band pan and a descendant pan (the full
 * player's title block) share one translation, so the screen underneath shows through while
 * the card moves. `animateIn` is the stack card's enter and the leave for a back or caret
 * pop. The auth Modal drives its own enter and uses this only for the drag.
 */
export function SlideUpDismissGesture({
  animateIn = false,
  children,
  childDriver = false,
  childDriverActive = true,
  enabled,
  onDismiss,
}: SlideUpDismissGestureProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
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
  const dismissingRef = useRef(false);
  const leavingRef = useRef(false);
  const childDriverActiveRef = useRef(childDriverActive);
  childDriverActiveRef.current = childDriverActive;

  const finishDismiss = useCallback(() => {
    if (dismissingRef.current) {
      return;
    }
    dismissingRef.current = true;
    onDismissRef.current();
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

  if (!enabled && !childDriver && !animateIn) {
    return children;
  }

  const card = (
    <Animated.View collapsable={false} style={[styles.root, { transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );

  const hosted = enabled ? <GestureDetector gesture={pan}>{card}</GestureDetector> : card;

  const withDismiss = (
    <SlideUpCardDismissContext.Provider value={playDismiss}>
      {hosted}
    </SlideUpCardDismissContext.Provider>
  );

  if (!childDriver) {
    return withDismiss;
  }

  return (
    <SlideUpDismissDriverContext.Provider value={driver}>
      {withDismiss}
    </SlideUpDismissDriverContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
