import { StyleSheet } from 'react-native';

import { formActionsTopGap } from '../../theme/screenLayout';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import type { FormActionsProps } from '../form/FormActions';
import { FormActions } from '../form/FormActions';

type AuthFormActionsProps = Omit<FormActionsProps, 'style'>;

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    submit: {
      marginTop: formActionsTopGap(tokens.spacing),
    },
  });

/**
 * The decision under an auth form. The seam above the buttons is `formActionsTopGap` and is
 * not a caller style, so login, sign-up, forgot password, and change password share it.
 */
export function AuthFormActions(props: AuthFormActionsProps) {
  const styles = useThemedStyles(createStyles);
  return <FormActions {...props} style={styles.submit} />;
}
