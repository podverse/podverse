import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../../theme/useTheme';

const BURST_MS = 1100;
const PARTICLE_COUNT = 14;

type BoostFireworksProps = {
  onFinished: () => void;
};

type ParticleProps = {
  color: string;
  delayMs: number;
  dx: number;
  dy: number;
};

function Particle({ color, delayMs, dx, dy }: ParticleProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delayMs,
      withTiming(1, { duration: BURST_MS, easing: Easing.out(Easing.quad) })
    );
  }, [delayMs, progress]);

  const style = useAnimatedStyle(() => {
    const travel = progress.value;
    return {
      opacity: 1 - travel,
      transform: [
        { translateX: dx * travel },
        { translateY: dy * travel },
        { scale: 1 - travel * 0.4 },
      ],
    };
  });

  return <Animated.View style={[styles.particle, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  burst: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  particle: {
    borderRadius: 4,
    height: 8,
    position: 'absolute',
    width: 8,
  },
});

/** Short burst over the boost sheet. It unmounts itself when the travel finishes. */
export function BoostFireworks({ onFinished }: BoostFireworksProps) {
  const { styles: themeStyles, tokens } = useTheme();
  const colors = [
    themeStyles.buttonSuccess.backgroundColor,
    tokens.text.warning,
    tokens.text.link,
    tokens.text.danger,
  ];

  useEffect(() => {
    const timer = setTimeout(onFinished, BURST_MS + 80);
    return () => {
      clearTimeout(timer);
    };
  }, [onFinished]);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.burst}
    >
      {Array.from({ length: PARTICLE_COUNT }, (_, index) => {
        const angle = (Math.PI * 2 * index) / PARTICLE_COUNT;
        const distance = 72 + (index % 3) * 18;
        return (
          <Particle
            color={colors[index % colors.length] ?? themeStyles.buttonSuccess.backgroundColor}
            delayMs={(index % 4) * 40}
            dx={Math.cos(angle) * distance}
            dy={Math.sin(angle) * distance - 24}
            key={index}
          />
        );
      })}
    </View>
  );
}
