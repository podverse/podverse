import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import type { DTOValueForValueAgreement } from '@podverse/helpers';

import { useAuth, useAuthPrompt } from '../../auth';
import { createMobileApiRequestService } from '../../auth/mobileApi';
import { recordValueForValueAgreementChoice } from '../../auth/syncAccountPrefs';
import { CopyMarkdown } from '../../components/content/CopyMarkdown';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { CallToActionSection } from '../../components/state/CallToActionSection';
import { LoadingSection } from '../../components/state/LoadingSection';
import { RetryableError } from '../../components/state/RetryableError';
import { BoostsAgreementBody } from '../../terms/BoostsAgreementBody';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

export function MoreBoostsAgreementScreen() {
  const { i18n, t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const { accessToken, account, clearSession, refreshToken, setAccount, setTokens, status } =
    useAuth();
  const { onRequestLogin } = useAuthPrompt();
  const signedIn = status === 'authenticated' && account !== null;
  const [agreement, setAgreement] = useState<DTOValueForValueAgreement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [decisionErrorKey, setDecisionErrorKey] = useState<string | null>(null);
  const authRef = useRef({ accessToken, clearSession, refreshToken, setTokens });
  authRef.current = { accessToken, clearSession, refreshToken, setTokens };
  const decisionInFlight = useRef(false);

  const load = useCallback(() => {
    const api = createMobileApiRequestService();
    if (api === null) {
      setHasError(true);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setHasError(false);
    let cancelled = false;
    void api
      .reqLegalValueForValueAgreement({ locale: i18n.language })
      .then((data) => {
        if (!cancelled) {
          setAgreement(data);
          setHasError(false);
        }
      })
      .catch((error: unknown) => {
        console.warn('[MoreBoostsAgreementScreen] load failed', error);
        if (!cancelled) {
          setHasError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [i18n.language]);

  useEffect(() => {
    const cleanup = load();
    return cleanup;
  }, [load, reloadKey]);

  const onDecision = (accepted: boolean): void => {
    if (!signedIn || decisionInFlight.current || agreement === null) {
      return;
    }
    decisionInFlight.current = true;
    setDecisionErrorKey(null);
    void recordValueForValueAgreementChoice({
      accepted,
      auth: authRef.current,
      setAccount,
    })
      .catch(() => {
        setDecisionErrorKey('errors.generic');
      })
      .finally(() => {
        decisionInFlight.current = false;
      });
  };

  const styles = StyleSheet.create({
    date: {
      ...typography.heading,
      color: tokens.text.link,
      marginBottom: tokens.spacing.lg,
    },
    signIn: {
      ...typography.prose,
      color: themeStyles.textPrimary.color,
      marginTop: tokens.spacing.lg,
    },
  });

  return (
    <MobileScreenContainer testID="boosts-agreement-screen">
      {isLoading ? <LoadingSection testID="boosts-agreement-loading" /> : null}
      {!isLoading && hasError ? (
        <RetryableError
          errorKey="boosts_agreement.load_error"
          onRetry={() => {
            setReloadKey((current) => current + 1);
          }}
          testID="boosts-agreement-error"
        />
      ) : null}
      {agreement !== null && !hasError && !isLoading ? (
        <>
          <Text style={styles.date}>
            {t('terms_acceptance.agreement_date', { agreement_date: agreement.version })}
          </Text>
          {signedIn ? (
            <BoostsAgreementBody
              accordionTestID="boosts-agreement-full"
              agreement={agreement}
              errorKey={decisionErrorKey}
              isLoading={false}
              noTestID="boosts-agreement-no"
              onDecision={onDecision}
              onRetry={() => {
                setReloadKey((current) => current + 1);
              }}
              yesTestID="boosts-agreement-yes"
            />
          ) : (
            <>
              <CopyMarkdown markdown={agreement.markdown} />
              <Text style={styles.signIn}>{t('boosts_agreement.sign_in')}</Text>
              <CallToActionSection
                actionLabelKey="authentication.login"
                messageKey="authentication.login_required"
                onAction={onRequestLogin}
                testID="boosts-agreement-sign-in"
              />
            </>
          )}
        </>
      ) : null}
    </MobileScreenContainer>
  );
}
