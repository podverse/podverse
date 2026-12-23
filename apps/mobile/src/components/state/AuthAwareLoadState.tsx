import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuthPrompt } from '../../auth/AuthPromptContext';
import { screenBodyInsets } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { CallToActionSection } from './CallToActionSection';
import { ListEmpty } from './ListEmpty';
import { LoadingSection } from './LoadingSection';
import { RetryableError } from './RetryableError';

type AuthAwareLoadStateProps = {
  children?: ReactNode;
  /**
   * Login-required body. Defaults to the generic `authentication.login_required` sentence.
   */
  authMessageKey?: string;
  emptyMessageKey?: string;
  emptyTestID?: string;
  errorKey: string | null;
  errorTestID?: string;
  /**
   * When false, auth, error, and empty fills do not add the page top/left/right inset. Use when
   * the host already supplies the gutter — for example `ListScreenBody` under a chip row.
   */
  inset?: boolean;
  isLoading: boolean;
  loadingTestID?: string;
  onRetry: () => void;
  showAuthRequired?: boolean;
  showEmpty?: boolean;
};

function TopFill({ children, inset }: { children: ReactNode; inset: boolean }) {
  const { tokens } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          ...(inset ? screenBodyInsets(tokens.spacing) : null),
          alignSelf: 'stretch',
        },
      }),
    [inset, tokens]
  );

  return <View style={styles.root}>{children}</View>;
}

export function AuthAwareLoadState({
  authMessageKey = 'authentication.login_required',
  children,
  emptyMessageKey,
  emptyTestID,
  errorKey,
  errorTestID,
  inset = true,
  isLoading,
  loadingTestID,
  onRetry,
  showAuthRequired = false,
  showEmpty = false,
}: AuthAwareLoadStateProps) {
  const { onRequestLogin } = useAuthPrompt();

  if (isLoading) {
    return <LoadingSection testID={loadingTestID} />;
  }

  if (errorKey !== null) {
    return (
      <TopFill inset={inset}>
        <RetryableError errorKey={errorKey} onRetry={onRetry} testID={errorTestID} />
      </TopFill>
    );
  }

  if (showAuthRequired) {
    return (
      <TopFill inset={inset}>
        <CallToActionSection
          actionLabelKey="authentication.login"
          messageKey={authMessageKey}
          onAction={onRequestLogin}
          testID={emptyTestID}
        />
      </TopFill>
    );
  }

  if (showEmpty && emptyMessageKey !== undefined) {
    return (
      <TopFill inset={inset}>
        <ListEmpty messageKey={emptyMessageKey} testID={emptyTestID} />
      </TopFill>
    );
  }

  return <>{children}</>;
}
