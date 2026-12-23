import { StackActions, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import type { DTOValueForValueAgreement } from '@podverse/helpers';
import { splitBoostsAgreementMarkdown } from '@podverse/helpers/boostsAgreement';

import { useAuth, useAuthPrompt } from '../../auth';
import { createMobileApiRequestService } from '../../auth/mobileApi';
import { recordValueForValueAgreementChoice } from '../../auth/syncAccountPrefs';
import { CopyMarkdown } from '../../components/content/CopyMarkdown';
import { Accordion } from '../../components/primitives/Accordion';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { CallToActionSection } from '../../components/state/CallToActionSection';
import { LoadingSection } from '../../components/state/LoadingSection';
import { RetryableError } from '../../components/state/RetryableError';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import { BoostsAgreementBody } from '../../terms/BoostsAgreementBody';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

type AgreementNavigation = NativeStackNavigationProp<MoreStackParamList>;

export function MoreBoostsAgreementScreen() {
  const { i18n, t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const navigation = useNavigation<AgreementNavigation>();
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

  const leaveWithoutSaving = (): void => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate(MORE_STACK_ROUTES.MoreValueProviders);
  };

  const onAccept = (): void => {
    if (!signedIn || decisionInFlight.current || agreement === null) {
      return;
    }
    decisionInFlight.current = true;
    setDecisionErrorKey(null);
    void recordValueForValueAgreementChoice({
      accepted: true,
      auth: authRef.current,
      setAccount,
    })
      .then(() => {
        navigation.dispatch(StackActions.popTo(MORE_STACK_ROUTES.MoreValueProviders));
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
      ...typography.body,
      color: tokens.text.secondary,
      marginBottom: tokens.spacing['2xl'],
    },
    signIn: {
      ...typography.prose,
      color: themeStyles.textPrimary.color,
      marginTop: tokens.spacing.lg,
    },
  });

  const signedOutSections =
    agreement === null ? null : splitBoostsAgreementMarkdown(agreement.markdown);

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
              acceptTestID="boosts-agreement-accept"
              agreement={agreement}
              cancelTestID="boosts-agreement-cancel"
              checkboxTestID="boosts-agreement-checkbox"
              errorKey={decisionErrorKey}
              howItWorksTestID="boosts-agreement-how-it-works"
              isLoading={false}
              onAccept={onAccept}
              onCancel={leaveWithoutSaving}
              onRetry={() => {
                setReloadKey((current) => current + 1);
              }}
              termsTestID="boosts-agreement-terms"
            />
          ) : (
            <>
              {signedOutSections !== null ? (
                <>
                  <Accordion
                    testID="boosts-agreement-how-it-works"
                    title={t('boosts_agreement.how_it_works')}
                  >
                    <CopyMarkdown markdown={signedOutSections.howItWorks} variant="legal" />
                  </Accordion>
                  <Accordion
                    testID="boosts-agreement-terms"
                    title={t('boosts_agreement.terms_and_conditions')}
                  >
                    <CopyMarkdown markdown={signedOutSections.terms} variant="legal" />
                  </Accordion>
                </>
              ) : (
                <CopyMarkdown markdown={agreement.markdown} variant="legal" />
              )}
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
