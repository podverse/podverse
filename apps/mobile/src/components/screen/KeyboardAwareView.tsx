import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { StyleProp, ViewInstance, ViewStyle } from 'react-native';
import { Keyboard, Platform, View } from 'react-native';

import { keyboardOverlapPadding } from './keyboardOverlap';

const KeyboardAwareOverlapContext = createContext(false);

export type KeyboardAwareViewProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function useKeyboardAwareOverlap(): boolean {
  return useContext(KeyboardAwareOverlapContext);
}

/**
 * Shrinks this host by the amount the keyboard covers, so content above the keyboard stays
 * reachable. Nested hosts skip a second shrink. iOS and Android share this path.
 */
export function KeyboardAwareView({ children, style, testID }: KeyboardAwareViewProps) {
  const nested = useKeyboardAwareOverlap();
  const viewRef = useRef<ViewInstance | null>(null);
  const keyboardScreenYRef = useRef<number | null>(null);
  const [paddingBottom, setPaddingBottom] = useState(0);

  const recompute = useCallback(() => {
    const node = viewRef.current;
    if (node === null) {
      return;
    }

    node.measureInWindow((_x, y, _width, height) => {
      setPaddingBottom(
        keyboardOverlapPadding({
          keyboardScreenY: keyboardScreenYRef.current,
          viewHeight: height,
          viewPageY: y,
        })
      );
    });
  }, []);

  useEffect(() => {
    if (nested) {
      return;
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, (event) => {
      keyboardScreenYRef.current = event.endCoordinates.screenY;
      recompute();
    });
    const hide = Keyboard.addListener(hideEvent, () => {
      keyboardScreenYRef.current = null;
      setPaddingBottom(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, [nested, recompute]);

  if (nested) {
    return (
      <View style={[{ flex: 1 }, style]} testID={testID}>
        {children}
      </View>
    );
  }

  return (
    <KeyboardAwareOverlapContext.Provider value={true}>
      <View
        collapsable={false}
        onLayout={recompute}
        ref={viewRef}
        style={[{ flex: 1 }, style, { paddingBottom }]}
        testID={testID}
      >
        {children}
      </View>
    </KeyboardAwareOverlapContext.Provider>
  );
}
