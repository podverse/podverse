import type { PropsWithChildren, ReactNode } from 'react';
import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { cancelAnimation, runOnJS, useSharedValue, withTiming } from 'react-native-reanimated';

import { useReduceMotion } from '../../hooks/useReduceMotion';
import { useOverlayStore } from './OverlayHost';
import { OverlayTransitionProvider } from './OverlayTransition';
import type { OverlayTransitionKind } from './overlayTransitions';
import { resolveOverlayTransitionDurations } from './overlayTransitions';

export type AppOverlayProps = PropsWithChildren<{
  /** Defaults to `fade`. `none` keeps the same-commit mount and unmount. */
  animation?: OverlayTransitionKind;
  /** Android hardware back while the overlay is open. Scrims route here too. */
  onRequestClose: () => void;
  visible: boolean;
}>;

type OverlayPhase = 'closing' | 'idle' | 'open';

/**
 * Presents `children` full-screen above the app, in the app's own window. Drop-in stand-in for an
 * RN `Modal` on in-app overlays — see `OverlayHost` for why none of them use `Modal`.
 *
 * Renders nothing in place; the content is handed to `OverlayOutlet`, which is mounted above the
 * navigator. Content therefore resolves context from the outlet's position, which carries every app
 * provider but not the navigator — overlays take their data and callbacks as props rather than
 * reading navigation state.
 *
 * `animation` defaults to `fade`. `none` and Reduce Motion both mount and unmount in the same
 * commit. A dismissal leaves the accessibility tree as soon as it is accepted, then finishes its
 * pixels; a closing overlay is not focusable and does not keep the app behind it hidden.
 *
 * Open and close progress is a Reanimated shared value. A later render cannot write the hidden
 * start value back over the scrim and panel while the outlet still owns taps.
 */
export function AppOverlay({
  animation = 'fade',
  children,
  onRequestClose,
  visible,
}: AppOverlayProps) {
  const store = useOverlayStore();
  const id = useId();
  const reduceMotion = useReduceMotion();
  const progress = useSharedValue(0);
  const generationRef = useRef(0);
  const phaseRef = useRef<OverlayPhase>('idle');
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const { enterMs, exitMs } = resolveOverlayTransitionDurations({
    kind: animation,
    reduceMotion,
  });

  const wrap = (node: ReactNode) => (
    <OverlayTransitionProvider kind={animation} progress={progress}>
      {node}
    </OverlayTransitionProvider>
  );

  const stopInFlight = () => {
    generationRef.current += 1;
    cancelAnimation(progress);
  };

  // Layout effect so the overlay lands in the same commit as the state that opened it, with no
  // frame of the screen showing through.
  useLayoutEffect(() => {
    const finishClose = (generation: number) => {
      if (generation !== generationRef.current || visibleRef.current) {
        return;
      }
      phaseRef.current = 'idle';
      store.removeEntry(id);
    };

    if (!visible) {
      if (phaseRef.current === 'idle') {
        store.removeEntry(id);
        return;
      }
      if (phaseRef.current === 'closing') {
        return;
      }

      stopInFlight();

      if (exitMs === 0) {
        progress.value = 0;
        phaseRef.current = 'idle';
        store.removeEntry(id);
        return;
      }

      store.beginClose(id);
      phaseRef.current = 'closing';
      const generation = generationRef.current;
      progress.value = withTiming(0, { duration: exitMs }, (finished) => {
        if (finished) {
          runOnJS(finishClose)(generation);
        }
      });
      return;
    }

    store.setEntry(id, wrap(children));

    if (phaseRef.current === 'open') {
      return;
    }

    stopInFlight();

    if (enterMs === 0) {
      progress.value = 1;
      phaseRef.current = 'open';
      return;
    }

    if (phaseRef.current === 'idle') {
      progress.value = 0;
    }

    progress.value = withTiming(1, { duration: enterMs });
    phaseRef.current = 'open';
  }, [animation, children, enterMs, exitMs, id, progress, store, visible]);

  useEffect(
    () => () => {
      stopInFlight();
      store.removeEntry(id);
    },
    [id, store]
  );

  useEffect(() => {
    if (!visible) {
      return;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onRequestClose();
      return true;
    });

    return () => {
      subscription.remove();
    };
  }, [onRequestClose, visible]);

  return null;
}
