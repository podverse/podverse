import { Pressable, StyleSheet, Text, View } from 'react-native';

import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';

type AuthAccountSwitchProps = {
  linkLabel: string;
  onPress: () => void;
  prompt: string;
  testID: string;
};

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    link: {
      color: tokens.text.link,
      fontSize: typography.subheading.fontSize,
      fontWeight: '600',
      lineHeight: typography.subheading.lineHeight,
    },
    prompt: {
      color: themeStyles.textPrimary.color,
      fontSize: typography.subheading.fontSize,
      lineHeight: typography.subheading.lineHeight,
    },
    promptBlock: {
      alignItems: 'flex-start',
      gap: tokens.spacing.sm,
      marginTop: tokens.spacing['2xl'],
    },
  });

/**
 * The sentence and link under submit that moves between login and sign-up. Sign-up's type
 * and spacing are the source: subheading, `spacing['2xl']` above the block, `spacing.sm`
 * between the sentence and the link.
 */
export function AuthAccountSwitch({ linkLabel, onPress, prompt, testID }: AuthAccountSwitchProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.promptBlock}>
      <Text style={styles.prompt}>{prompt}</Text>
      <Pressable accessibilityRole="link" onPress={onPress} testID={testID}>
        <Text style={styles.link}>{linkLabel}</Text>
      </Pressable>
    </View>
  );
}
