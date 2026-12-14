import type { PropsWithChildren } from 'react';
import { createContext, useContext, useMemo } from 'react';
import type { ViewProps } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { makeMutable, useAnimatedStyle } from 'react-native-reanimated';

import type { OverlayTransitionKind } from './overlayTransitions';
import { OVERLAY_SHEET_TRAVEL } from './overlayTransitions';

type OverlayTransitionValue = {
  kind: OverlayTransitionKind;
  progress: SharedValue<number>;
};

const fallbackTransition: OverlayTransitionValue = {
  kind: 'none',
  progress: makeMutable(1),
};

const OverlayTransitionContext = createContext<OverlayTransitionValue>(fallbackTransition);

export function OverlayTransitionProvider({
  children,
  kind,
  progress,
}: PropsWithChildren<{
  kind: OverlayTransitionKind;
  progress: SharedValue<number>;
}>) {
  const value = useMemo(() => ({ kind, progress }), [kind, progress]);

  return (
    <OverlayTransitionContext.Provider value={value}>{children}</OverlayTransitionContext.Provider>
  );
}

export const useOverlayTransition = (): OverlayTransitionValue =>
  useContext(OverlayTransitionContext);

/**
 * Dim backdrop, or a whole-layer fade when the overlay has no separate panel. Opacity follows the
 * overlay's progress; this role never slides.
 */
export function OverlayScrim({ children, style, ...rest }: ViewProps) {
  const { progress } = useOverlayTransition();
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  return (
    <Animated.View style={[style, animatedStyle]} {...rest}>
      {children}
    </Animated.View>
  );
}

/**
 * Overlay content panel. Fades with the overlay's progress, and rises a short distance when the
 * overlay's animation is `slide`.
 */
export function OverlayPanel({ children, style, ...rest }: ViewProps) {
  const { kind, progress } = useOverlayTransition();
  const animatedStyle = useAnimatedStyle(() => {
    const opacity = progress.value;

    if (kind !== 'slide') {
      return { opacity };
    }

    return {
      opacity,
      transform: [{ translateY: (1 - progress.value) * OVERLAY_SHEET_TRAVEL }],
    };
  });

  return (
    <Animated.View style={[style, animatedStyle]} {...rest}>
      {children}
    </Animated.View>
  );
}
