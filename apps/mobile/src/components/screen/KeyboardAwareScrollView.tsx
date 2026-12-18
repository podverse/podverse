import type { Ref } from 'react';
import { forwardRef, useCallback, useEffect, useRef } from 'react';
import type {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
  ScrollViewProps,
} from 'react-native';
import { Keyboard, Platform, ScrollView, TextInput } from 'react-native';

import { focusedFieldScrollDelta } from './keyboardOverlap';

const FOCUS_SCROLL_GAP = 8;

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') {
    ref(value);
    return;
  }

  if (ref === null || ref === undefined) {
    return;
  }

  ref.current = value;
}

function focusedInput() {
  const current = TextInput.State.currentlyFocusedInput();
  if (current === undefined || current === null) {
    return null;
  }

  return current;
}

/**
 * Form scroller that keeps the focused field inside the viewport after the keyboard host
 * shrinks. Pair it with `KeyboardAwareView`, or with `MobileScreenContainer`, which already
 * shrinks.
 */
export const KeyboardAwareScrollView = forwardRef<ScrollViewInstance, ScrollViewProps>(
  function KeyboardAwareScrollView({ onScroll, ...props }, ref) {
    const scrollRef = useRef<ScrollViewInstance | null>(null);
    const offsetYRef = useRef(0);

    const setScrollRef = useCallback(
      (node: ScrollViewInstance | null) => {
        scrollRef.current = node;
        assignRef(ref, node);
      },
      [ref]
    );

    const scrollFocusedFieldIntoView = useCallback(() => {
      const input = focusedInput();
      const scrollView = scrollRef.current;
      if (input === null || scrollView === null) {
        return;
      }

      input.measureInWindow((_fieldX, fieldPageY, _fieldWidth, fieldHeight) => {
        scrollView.measureInWindow((_scrollX, viewportPageY, _scrollWidth, viewportHeight) => {
          const delta = focusedFieldScrollDelta({
            extraGap: FOCUS_SCROLL_GAP,
            fieldHeight,
            fieldPageY,
            viewportHeight,
            viewportPageY,
          });
          if (delta === 0) {
            return;
          }

          scrollView.scrollTo({
            animated: true,
            y: Math.max(0, offsetYRef.current + delta),
          });
        });
      });
    }, []);

    useEffect(() => {
      const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
      const show = Keyboard.addListener(showEvent, () => {
        requestAnimationFrame(() => {
          scrollFocusedFieldIntoView();
        });
      });

      return () => {
        show.remove();
      };
    }, [scrollFocusedFieldIntoView]);

    const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
      offsetYRef.current = event.nativeEvent.contentOffset.y;
      onScroll?.(event);
    };

    return (
      <ScrollView
        {...props}
        keyboardShouldPersistTaps={props.keyboardShouldPersistTaps ?? 'handled'}
        onScroll={handleScroll}
        ref={setScrollRef}
        scrollEventThrottle={props.scrollEventThrottle ?? 16}
      />
    );
  }
);
