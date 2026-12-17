import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DTOValueForValueAgreement } from '@podverse/helpers';
import { getValueForValueAgreementChoice } from '@podverse/helpers/boostsAgreement';
import {
  BOOST_PAYMENT_METHODS,
  type BoostPaymentMethodDescriptor,
  boostPaymentMethodDisplay,
  type BoostPaymentMethodPreferences,
  boostPaymentMethodsForRail,
  type BoostPaymentMethodTone,
  boostRailLabelKey,
  preferredBoostPaymentMethodKey,
} from '@podverse/v4v-helpers';

import { requestWithMobileAuthRefresh, useAuth, useAuthPrompt } from '../../auth';
import { recordValueForValueAgreementChoice } from '../../auth/syncAccountPrefs';
import { FormActions } from '../../components/form';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { SectionCard } from '../../components/section/SectionCard';
import { SectionHeading } from '../../components/section/SectionHeading';
import { CallToActionSection } from '../../components/state/CallToActionSection';
import { LoadingSection } from '../../components/state/LoadingSection';
import { RetryableError } from '../../components/state/RetryableError';
import { getMobileConfig } from '../../config';
import { bindTranslate } from '../../i18n/bindTranslate';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import { BoostsAgreementBody } from '../../terms/BoostsAgreementBody';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import {
  readBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from '../../v4v/boostPaymentMethodPreference';
import { runBoostSetupReturn, setBoostSetupReturn } from '../../v4v/boostSetupReturn';
import { boostsSetupView } from '../../v4v/boostsSetupView';
import { nwcPaymentMethodAdapter } from '../../v4v/nwc/nwcController';

type AgreementLoad = 'idle' | 'loading' | 'ready' | 'error';

type ValueProvidersNavigation = NativeStackNavigationProp<MoreStackParamList>;

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    cardBody: {
      gap: settingsCardInnerGap(tokens.spacing),
    },
    connected: {
      ...typography.prose,
      color: themeStyles.buttonSuccess.backgroundColor,
      flexShrink: 1,
    },
    connectedDot: {
      backgroundColor: themeStyles.buttonSuccess.backgroundColor,
      borderRadius: 4,
      height: 8,
      width: 8,
    },
    connectedRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.spacing.sm,
    },
    danger: {
      ...typography.prose,
      color: tokens.text.danger,
    },
    page: {
      gap: settingsCardGap(tokens.spacing),
    },
    agreementLink: {
      ...typography.prose,
      color: tokens.text.link,
      textDecorationLine: 'underline',
    },
    primary: {
      ...typography.prose,
      color: themeStyles.textPrimary.color,
    },
    statusBlock: {
      gap: settingsCardInnerGap(tokens.spacing),
    },
  });

const mobileBoostRails = (): string[] => {
  const rails: string[] = [];
  for (const method of BOOST_PAYMENT_METHODS) {
    if (!method.surfaces.includes('mobile') || rails.includes(method.rail)) {
      continue;
    }
    rails.push(method.rail);
  }
  return rails;
};

const MOBILE_BOOST_RAILS = mobileBoostRails();

const statusKey = (tone: BoostPaymentMethodTone): string => {
  switch (tone) {
    case 'pending':
      return 'value.payment_methods.status.checking';
    case 'connected':
      return 'value.payment_methods.status.connected';
    case 'reconnect':
      return 'value.payment_methods.status.reconnect';
    case 'not_connected':
      return 'value.payment_methods.status.not_connected';
    case 'unavailable':
      return 'value.payment_methods.status.unavailable';
  }
};

function NwcMethodCard({
  method,
  onSetDefault,
  prefs,
  rail,
}: {
  method: BoostPaymentMethodDescriptor;
  onSetDefault: (rail: string, methodKey: string) => void;
  prefs: BoostPaymentMethodPreferences;
  rail: string;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<ValueProvidersNavigation>();
  const state = useSyncExternalStore(
    nwcPaymentMethodAdapter.subscribe,
    nwcPaymentMethodAdapter.getState
  );
  const display = boostPaymentMethodDisplay(state);
  const translate = bindTranslate(t);
  const isDefault = preferredBoostPaymentMethodKey(prefs, rail) === method.key;
  const statusStyle =
    display.tone === 'connected'
      ? styles.connected
      : display.tone === 'reconnect'
        ? styles.danger
        : styles.primary;

  const openNwc = (): void => {
    navigation.navigate(MORE_STACK_ROUTES.MoreNwcConnect);
  };

  const openLabel =
    display.tone === 'connected'
      ? t('value.nwc.title')
      : display.tone === 'reconnect'
        ? t('value.payment_methods.action.reconnect')
        : display.tone === 'not_connected'
          ? t('value.payment_methods.action.set_up')
          : null;
  const openTestID =
    display.tone === 'connected'
      ? 'value-for-value-open-nwc'
      : display.tone === 'reconnect'
        ? 'value-for-value-reconnect-nwc'
        : display.tone === 'not_connected'
          ? 'value-for-value-set-up-nwc'
          : null;

  const status = (
    <Text
      accessibilityLiveRegion="polite"
      accessibilityState={display.tone === 'pending' ? { busy: true } : undefined}
      style={statusStyle}
      testID={`value-for-value-status-${method.key}`}
    >
      {t(statusKey(display.tone))}
    </Text>
  );

  return (
    <SectionCard
      heading={translate(method.labelKey)}
      testID={`value-for-value-method-${method.key}`}
    >
      <View style={styles.cardBody}>
        <Text style={styles.primary} testID={`value-for-value-description-${method.key}`}>
          {t('value.payment_methods.nwc.description')}
        </Text>
        {display.tone === 'connected' ? (
          <View style={styles.connectedRow}>
            <View accessible={false} style={styles.connectedDot} />
            {status}
          </View>
        ) : (
          status
        )}
        {openLabel !== null && openTestID !== null ? (
          <FormActions
            actions={[
              {
                label: openLabel,
                onPress: openNwc,
                testID: openTestID,
                variant: 'secondary',
              },
            ]}
          />
        ) : null}
        {isDefault ? (
          <Text style={styles.primary} testID={`value-for-value-default-${method.key}`}>
            {t('value.payment_methods.action.default')}
          </Text>
        ) : (
          <FormActions
            actions={[
              {
                label: t('value.payment_methods.action.set_default'),
                onPress: () => {
                  onSetDefault(rail, method.key);
                },
                testID: `value-for-value-set-default-${method.key}`,
                variant: 'secondary',
              },
            ]}
          />
        )}
      </View>
    </SectionCard>
  );
}

function PaymentMethodCard({
  method,
  onSetDefault,
  prefs,
  rail,
}: {
  method: BoostPaymentMethodDescriptor;
  onSetDefault: (rail: string, methodKey: string) => void;
  prefs: BoostPaymentMethodPreferences;
  rail: string;
}) {
  switch (method.key) {
    case 'nwc':
      return (
        <NwcMethodCard method={method} onSetDefault={onSetDefault} prefs={prefs} rail={rail} />
      );
    case 'webln':
      return null;
  }
}

export function ValueProvidersScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<ValueProvidersNavigation>();
  const route = useRoute<RouteProp<MoreStackParamList, 'MoreValueProviders'>>();
  const { accessToken, account, clearSession, refreshToken, setAccount, setTokens, status } =
    useAuth();
  const { onRequestLogin } = useAuthPrompt();
  const signedIn = status === 'authenticated';
  const accountReady = signedIn && account !== null;
  const accountId = accountReady && account !== null ? account.id_text : null;
  const hasAccessToken = accessToken !== null && accessToken !== '';
  const v4vEnabled = getMobileConfig().isV4vEnabled;
  const fromBoost = route.params?.from === 'boost';
  const translate = bindTranslate(t);

  const [agreementLoad, setAgreementLoad] = useState<AgreementLoad>('idle');
  const [agreement, setAgreement] = useState<DTOValueForValueAgreement | null>(null);
  const [version, setVersion] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [decisionErrorKey, setDecisionErrorKey] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [prefs, setPrefs] = useState<BoostPaymentMethodPreferences>({});
  const [defaultError, setDefaultError] = useState(false);

  const authRef = useRef({ accessToken, clearSession, refreshToken, setTokens });
  authRef.current = { accessToken, clearSession, refreshToken, setTokens };
  const decisionInFlight = useRef(false);
  const defaultInFlight = useRef(false);
  const mountedRef = useRef(true);

  const reloadAgreement = useCallback(() => {
    setReloadKey((current) => current + 1);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      setBoostSetupReturn(null);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void readBoostPaymentMethodPreferences().then((next) => {
      if (!cancelled) {
        setPrefs(next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!signedIn) {
      setAgreement(null);
      setVersion('');
      setAgreementLoad('idle');
      setReviewing(false);
      setDecisionErrorKey(null);
      return;
    }
    if (!hasAccessToken || accountId === null) {
      setAgreementLoad('loading');
      return;
    }

    let cancelled = false;
    setAgreementLoad('loading');
    setDecisionErrorKey(null);
    void requestWithMobileAuthRefresh(authRef.current, (api) =>
      api.reqLegalValueForValueAgreement()
    )
      .then((data) => {
        if (cancelled) {
          return;
        }
        const loadedVersion: unknown = data.version;
        setAgreement(data);
        setVersion(typeof loadedVersion === 'string' ? loadedVersion : '');
        setAgreementLoad('ready');
      })
      .catch((error: unknown) => {
        console.warn('[ValueProvidersScreen] Value for Value agreement load failed', error);
        if (cancelled) {
          return;
        }
        setAgreement(null);
        setVersion('');
        setAgreementLoad('error');
      });

    return () => {
      cancelled = true;
    };
  }, [accountId, hasAccessToken, reloadKey, signedIn]);

  const choice =
    accountReady && account !== null && version !== ''
      ? getValueForValueAgreementChoice(account.account_settings ?? null, version)
      : null;

  const view = boostsSetupView({
    accountReady,
    agreementLoad,
    choice,
    reviewing,
    signedIn,
    v4vEnabled,
    version,
  });

  const onDecision = (accepted: boolean): void => {
    if (decisionInFlight.current) {
      return;
    }
    if (accepted && agreement === null) {
      return;
    }
    decisionInFlight.current = true;
    setDecisionErrorKey(null);
    void recordValueForValueAgreementChoice({
      accepted,
      auth: authRef.current,
      setAccount,
    })
      .then(() => {
        if (mountedRef.current) {
          setReviewing(false);
        }
      })
      .catch(() => {
        if (mountedRef.current) {
          setDecisionErrorKey('errors.generic');
        }
      })
      .finally(() => {
        decisionInFlight.current = false;
      });
  };

  const onSetDefault = (rail: string, methodKey: string): void => {
    if (defaultInFlight.current) {
      return;
    }
    defaultInFlight.current = true;
    setDefaultError(false);
    void writePreferredBoostPaymentMethod(rail, methodKey)
      .then((result) => {
        if (!mountedRef.current) {
          return;
        }
        if (result.saved) {
          setPrefs(result.prefs);
          return;
        }
        setDefaultError(true);
      })
      .finally(() => {
        defaultInFlight.current = false;
      });
  };

  const onBackToBoost = (): void => {
    runBoostSetupReturn(() => {
      navigation.goBack();
    });
  };

  const onLeaveAgreement = (): void => {
    if (reviewing && choice === 'allowed') {
      setReviewing(false);
      return;
    }
    if (fromBoost) {
      onBackToBoost();
      return;
    }
    navigation.goBack();
  };

  return (
    <MobileScreenContainer testID="value-providers-screen">
      <View style={styles.page}>
        {fromBoost ? (
          <FormActions
            actions={[
              {
                label: t('value.payment_methods.back_to_boost'),
                onPress: onBackToBoost,
                testID: 'value-for-value-back-to-boost',
                variant: 'secondary',
              },
            ]}
          />
        ) : null}
        {view === 'sign_in' ? (
          <CallToActionSection
            actionLabelKey="authentication.login"
            messageKey="authentication.login_required"
            onAction={onRequestLogin}
            testID="value-providers-sign-in"
          />
        ) : null}
        {view === 'build_unavailable' ? (
          <Text style={styles.primary} testID="value-for-value-unavailable">
            {t('value.nwc.build_unavailable')}
          </Text>
        ) : null}
        {view === 'loading' ? <LoadingSection /> : null}
        {view === 'load_error' ? (
          <RetryableError
            errorKey="errors.generic"
            onRetry={reloadAgreement}
            testID="value-for-value-agreement-error"
          />
        ) : null}
        {view === 'agreement' ? (
          <View testID="value-for-value-agreement">
            <BoostsAgreementBody
              acceptLabel={t('misc.continue')}
              accordionTestID="value-for-value-agreement-full-agreement"
              actionsLayout="row"
              agreement={agreement}
              errorKey={decisionErrorKey}
              isLoading={false}
              noTestID="value-for-value-agreement-cancel"
              onDecision={onDecision}
              onReject={onLeaveAgreement}
              onRetry={reloadAgreement}
              rejectLabel={t('misc.cancel')}
              yesTestID="value-for-value-agreement-continue"
            />
          </View>
        ) : null}
        {view === 'wallets' ? (
          <>
            {signedIn && version !== '' && choice === 'allowed' ? (
              <Text style={styles.primary} testID="value-for-value-agreement-status">
                {t('value.payment_methods.agreement.accepted')}{' '}
                <Text
                  accessibilityRole="link"
                  onPress={() => {
                    setReviewing(true);
                  }}
                  style={styles.agreementLink}
                  testID="value-for-value-agreement-link"
                >
                  {t('value.payment_methods.agreement.link')}
                </Text>
              </Text>
            ) : null}
            {signedIn && version !== '' && choice === 'opted_out' ? (
              <View style={styles.statusBlock}>
                <Text style={styles.primary} testID="value-for-value-agreement-status">
                  {t('value.payment_methods.agreement.declined')}
                </Text>
                <FormActions
                  actions={[
                    {
                      label: t('value.payment_methods.agreement.review'),
                      onPress: () => {
                        setReviewing(true);
                      },
                      testID: 'value-for-value-agreement-review',
                      variant: 'secondary',
                    },
                  ]}
                />
              </View>
            ) : null}
            {MOBILE_BOOST_RAILS.map((rail) => {
              const labelKey = boostRailLabelKey(rail);
              return (
                <View key={rail}>
                  {labelKey !== null ? (
                    <SectionHeading testID={`value-for-value-rail-${rail}`}>
                      {translate(labelKey)}
                    </SectionHeading>
                  ) : null}
                  {boostPaymentMethodsForRail(rail, 'mobile').map((method) => (
                    <PaymentMethodCard
                      key={method.key}
                      method={method}
                      onSetDefault={onSetDefault}
                      prefs={prefs}
                      rail={rail}
                    />
                  ))}
                </View>
              );
            })}
            {defaultError ? (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.danger}
                testID="value-for-value-default-error"
              >
                {t('value.payment_methods.default_error')}
              </Text>
            ) : null}
          </>
        ) : null}
      </View>
    </MobileScreenContainer>
  );
}
