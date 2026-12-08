import type { ReactNode } from 'react';
import { createContext, useContext, useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import type { GestureType } from 'react-native-gesture-handler';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import {
  SLIDE_UP_DISMISS_ACTIVATE_OFFSET_Y,
  SLIDE_UP_DISMISS_FAIL_OFFSET_X,
  useSlideUpDismissDriver,
} from '../../navigation/SlideUpDismissGesture';
import { FULL_PLAYER_REGION_TOP_PADDING } from '../../screens/player/fullPlayerLayout';

/**
 * Upward travel that releases the title drag so the outer column can scroll. A little past the
 * activate offset, so a small upward jitter does not cancel a downward dismiss. A single negative
 * `failOffsetY` sets only that upward bound.
 */
const TITLE_DISMISS_FAIL_OFFSET_Y = -12;

const FullPlayerOuterScrollGestureContext = createContext<GestureType | null>(null);

export function FullPlayerOuterScrollGestureProvider({
  children,
  gesture,
}: {
  children: ReactNode;
  gesture: GestureType;
}): ReactNode {
  return (
    <FullPlayerOuterScrollGestureContext.Provider value={gesture}>
      {children}
    </FullPlayerOuterScrollGestureContext.Provider>
  );
}

type FullPlayerTitleDismissProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Downward drag on the full-player title block. It translates the slide-up card and leaves taps
 * to the pressables inside. An upward or sideways move fails so the outer column can scroll.
 * The gap above the titles is part of the drag, so it meets the header-band dismiss.
 */
export function FullPlayerTitleDismiss({
  children,
  style,
}: FullPlayerTitleDismissProps): ReactNode {
  const driver = useSlideUpDismissDriver();
  const outerScroll = useContext(FullPlayerOuterScrollGestureContext);

  const pan = useMemo(() => {
    if (driver === null) {
      return null;
    }

    let gesture = Gesture.Pan()
      .runOnJS(true)
      .enabled(driver.active)
      .maxPointers(1)
      .activeOffsetY(SLIDE_UP_DISMISS_ACTIVATE_OFFSET_Y)
      .failOffsetY(TITLE_DISMISS_FAIL_OFFSET_Y)
      .failOffsetX([-SLIDE_UP_DISMISS_FAIL_OFFSET_X, SLIDE_UP_DISMISS_FAIL_OFFSET_X])
      .hitSlop({ top: FULL_PLAYER_REGION_TOP_PADDING })
      .onUpdate((event) => {
        driver.drag(event.translationY);
      })
      .onEnd((event) => {
        driver.release(event.translationY, event.velocityY);
      });

    if (driver.active && outerScroll !== null) {
      gesture = gesture.blocksExternalGesture(outerScroll);
    }

    return gesture;
  }, [driver, outerScroll]);

  if (pan === null) {
    return (
      <View pointerEvents="box-none" style={style}>
        {children}
      </View>
    );
  }

  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false} pointerEvents="box-none" style={style}>
        {children}
      </View>
    </GestureDetector>
  );
}
