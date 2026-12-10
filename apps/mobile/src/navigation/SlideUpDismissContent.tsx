import type { ReactNode } from 'react';
import { createContext, useContext, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { GestureType } from 'react-native-gesture-handler';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import {
  SLIDE_UP_DISMISS_ACTIVATE_OFFSET_Y,
  SLIDE_UP_DISMISS_FAIL_OFFSET_X,
  SLIDE_UP_DISMISS_FAIL_OFFSET_Y,
  useSlideUpDismissDriver,
  useSlideUpDismissScroll,
  useSlideUpDismissScrollState,
} from './SlideUpDismissGesture';
import { SLIDE_UP_DISMISS_STRIP_HEIGHT } from './slideUpScreen';

const SlideUpDismissStripContext = createContext<GestureType | null>(null);

/** The strip pan, so a row gesture under it can keep the touch. Null outside the strip. */
export function useSlideUpDismissStripGesture(): GestureType | null {
  return useContext(SlideUpDismissStripContext);
}

/**
 * The 94pt under the header. A downward drag there moves the card. An upward or sideways drag
 * fails so the body can scroll and horizontal controls keep the touch. The pan is limited to
 * that height of this view. It is off once the card's scroll view leaves the top.
 */
export function SlideUpDismissContent({ children }: { children: ReactNode }): ReactNode {
  const driver = useSlideUpDismissDriver();
  const scroll = useSlideUpDismissScrollState();
  const armed = scroll?.armed ?? true;
  const scrollGesture = scroll?.gesture;

  const pan = useMemo(() => {
    let gesture = Gesture.Pan()
      .runOnJS(true)
      .enabled(driver !== null && driver.active && armed)
      .maxPointers(1)
      .activeOffsetY(SLIDE_UP_DISMISS_ACTIVATE_OFFSET_Y)
      .failOffsetY(SLIDE_UP_DISMISS_FAIL_OFFSET_Y)
      .failOffsetX([-SLIDE_UP_DISMISS_FAIL_OFFSET_X, SLIDE_UP_DISMISS_FAIL_OFFSET_X])
      .hitSlop({ height: SLIDE_UP_DISMISS_STRIP_HEIGHT, top: 0 });

    if (driver !== null) {
      gesture = gesture
        .onUpdate((event) => {
          driver.drag(event.translationY);
        })
        .onEnd((event) => {
          driver.release(event.translationY, event.velocityY);
        });
    }

    if (scrollGesture !== undefined) {
      gesture = gesture.blocksExternalGesture(scrollGesture);
    }

    return gesture;
  }, [armed, driver, scrollGesture]);

  if (driver === null) {
    return children;
  }

  return (
    <SlideUpDismissStripContext.Provider value={pan}>
      <GestureDetector gesture={pan}>
        <View collapsable={false} style={styles.root}>
          {children}
        </View>
      </GestureDetector>
    </SlideUpDismissStripContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

/**
 * Renders the strip under a `SlideUpDismissGesture` in the same screen. The scroll binding is
 * created here, inside that gesture, so the list and the strip share one card.
 */
export function SlideUpDismissFrame({
  children,
}: {
  children: (scroll: ReturnType<typeof useSlideUpDismissScroll>) => ReactNode;
}): ReactNode {
  const scroll = useSlideUpDismissScroll();
  return <SlideUpDismissContent>{children(scroll)}</SlideUpDismissContent>;
}
