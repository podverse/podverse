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
import { useTheme } from '../../theme/useTheme';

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

function useFullPlayerTitleDismissPan(): GestureType | null {
  const driver = useSlideUpDismissDriver();
  const outerScroll = useContext(FullPlayerOuterScrollGestureContext);

  return useMemo(() => {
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
}

/**
 * Downward drag on the full-player titles. It translates the slide-up card and leaves taps to
 * the pressables inside. An upward or sideways move fails so the outer column can scroll.
 *
 * The gesture view includes the space under the title bar and the side gutters beside the
 * titles. Those areas are padding on this view, so a drag that starts there hits this view.
 * The title block keeps the height and alignment it is given.
 */
export function FullPlayerTitleDismiss({
  children,
  style,
}: FullPlayerTitleDismissProps): ReactNode {
  const { tokens } = useTheme();
  const pan = useFullPlayerTitleDismissPan();
  const gutter = tokens.spacing.lg;
  const hitStyle = useMemo(
    (): ViewStyle => ({
      paddingHorizontal: gutter,
      paddingTop: FULL_PLAYER_REGION_TOP_PADDING,
      width: '100%',
    }),
    [gutter]
  );

  const hit = (
    <View collapsable={false} pointerEvents={pan === null ? 'box-none' : 'auto'} style={hitStyle}>
      <View pointerEvents="box-none" style={style}>
        {children}
      </View>
    </View>
  );

  if (pan === null) {
    return hit;
  }

  return <GestureDetector gesture={pan}>{hit}</GestureDetector>;
}
