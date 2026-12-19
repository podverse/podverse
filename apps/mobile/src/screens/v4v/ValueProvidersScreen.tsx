import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { getValueForValueAgreementChoice } from '@podverse/helpers/boostsAgreement';
import {
  BOOST_PAYMENT_METHODS,
  BOOST_PAYMENT_STATE_UNAVAILABLE_HERE,
  type BoostPaymentMethodDescriptor,
  boostPaymentMethodDisplay,
  type BoostPaymentMethodPreferences,
  boostPaymentMethodsForRail,
  type BoostPaymentMethodTone,
  boostRailLabelKey,
  boostsSupportedMethodsText,
  isBoostPaymentMethodRailSupported,
  preferredBoostPaymentMethodKey,
} from '@podverse/v4v-helpers';

import { requestWithMobileAuthRefresh, useAuth, useAuthPrompt } from '../../auth';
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
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import {
  getBoostPaymentMethodPreferences,
  isBoostPaymentMethodPreferencesHydrated,
  subscribeBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from '../../v4v/boostPaymentMethodPreference';
import { boostsSetupView } from '../../v4v/boostsSetupView';
import { nwcConnectedBalanceText } from '../../v4v/nwc/nwcBalanceRefresh';
import { nwcPaymentMethodAdapter } from '../../v4v/nwc/nwcController';
import { useNwcBalanceWhileShown } from '../../v4v/nwc/useNwcBalanceWhileShown';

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
  preferencesReady,
  prefs,
  rail,
  screenFocused,
  setupAllowed,
}: {
  method: BoostPaymentMethodDescriptor;
  onSetDefault: (rail: string, methodKey: string) => void;
  preferencesReady: boolean;
  prefs: BoostPaymentMethodPreferences;
  rail: string;
  screenFocused: boolean;
  setupAllowed: boolean;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<ValueProvidersNavigation>();
  const adapterState = useSyncExternalStore(
    nwcPaymentMethodAdapter.subscribe,
    nwcPaymentMethodAdapter.getState
  );
  const methodRailOn = isBoostPaymentMethodRailSupported(method.key, getMobileConfig().boostRails);
  const state = methodRailOn ? adapterState : BOOST_PAYMENT_STATE_UNAVAILABLE_HERE;
  const display = boostPaymentMethodDisplay(state);
  const balanceText = methodRailOn
    ? nwcConnectedBalanceText(adapterState, t('value.nwc.balance_unavailable'), (count) =>
        t('value.nwc.balance_sats', { count })
      )
    : null;
  useNwcBalanceWhileShown(screenFocused && balanceText !== null);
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

  if (!setupAllowed && display.tone !== 'connected') {
    return null;
  }

  const openLabel =
    display.tone === 'connected'
      ? t('value.nwc.title')
      : !setupAllowed
        ? null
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
        {balanceText !== null ? (
          <View testID={`value-for-value-balance-${method.key}`}>
            <Text style={styles.primary}>{t('value.nwc.balance')}</Text>
            <Text style={styles.primary}>{balanceText}</Text>
          </View>
        ) : null}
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
        {setupAllowed && preferencesReady ? (
          isDefault ? (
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
          )
        ) : null}
      </View>
    </SectionCard>
  );
}

function PaymentMethodCard({
  method,
  onSetDefault,
  preferencesReady,
  prefs,
  rail,
  screenFocused,
  setupAllowed,
}: {
  method: BoostPaymentMethodDescriptor;
  onSetDefault: (rail: string, methodKey: string) => void;
  preferencesReady: boolean;
  prefs: BoostPaymentMethodPreferences;
  rail: string;
  screenFocused: boolean;
  setupAllowed: boolean;
}) {
  switch (method.key) {
    case 'nwc':
      return (
        <NwcMethodCard
          method={method}
          onSetDefault={onSetDefault}
          preferencesReady={preferencesReady}
          prefs={prefs}
          rail={rail}
          screenFocused={screenFocused}
          setupAllowed={setupAllowed}
        />
      );
    case 'webln':
      return null;
  }
}

export function ValueProvidersScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<ValueProvidersNavigation>();
  const { accessToken, account, clearSession, refreshToken, setTokens, status } = useAuth();
  const { onRequestLogin } = useAuthPrompt();
  const signedIn = status === 'authenticated';
  const accountReady = signedIn && account !== null;
  const accountId = accountReady && account !== null ? account.id_text : null;
  const hasAccessToken = accessToken !== null && accessToken !== '';
  const v4vEnabled = getMobileConfig().isV4vEnabled;
  const translate = bindTranslate(t);
  const nwcState = useSyncExternalStore(
    nwcPaymentMethodAdapter.subscribe,
    nwcPaymentMethodAdapter.getState
  );
  const nwcConnected = nwcState.status === 'connected';

  const [agreementLoad, setAgreementLoad] = useState<AgreementLoad>('idle');
  const [version, setVersion] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [defaultError, setDefaultError] = useState(false);
  const [screenFocused, setScreenFocused] = useState(false);
  const preferencesReady = useSyncExternalStore(
    subscribeBoostPaymentMethodPreferences,
    isBoostPaymentMethodPreferencesHydrated
  );
  const prefs = useSyncExternalStore(
    subscribeBoostPaymentMethodPreferences,
    getBoostPaymentMethodPreferences
  );

  const authRef = useRef({ accessToken, clearSession, refreshToken, setTokens });
  authRef.current = { accessToken, clearSession, refreshToken, setTokens };
  const defaultInFlight = useRef(false);
  const mountedRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      return () => {
        setScreenFocused(false);
      };
    }, [])
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!signedIn) {
      setVersion('');
      setAgreementLoad('idle');
      return;
    }
    if (!hasAccessToken || accountId === null) {
      setAgreementLoad('loading');
      return;
    }

    let cancelled = false;
    setAgreementLoad('loading');
    void requestWithMobileAuthRefresh(authRef.current, (api) =>
      api.reqLegalValueForValueAgreement()
    )
      .then((data) => {
        if (cancelled) {
          return;
        }
        const loadedVersion: unknown = data.version;
        setVersion(typeof loadedVersion === 'string' ? loadedVersion : '');
        setAgreementLoad('ready');
      })
      .catch((error: unknown) => {
        console.warn('[ValueProvidersScreen] Value for Value agreement load failed', error);
        if (cancelled) {
          return;
        }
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
    reviewing: false,
    signedIn,
    v4vEnabled,
    version,
  });

  const openAgreement = (): void => {
    navigation.navigate(MORE_STACK_ROUTES.MoreBoostsAgreement);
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
        if (!result.saved) {
          setDefaultError(true);
        }
      })
      .finally(() => {
        defaultInFlight.current = false;
      });
  };

  const setupAllowed = choice === 'allowed';
  const showRemoveOnly = choice === 'stale_acceptance' && nwcConnected;
  const supportedMethods = boostsSupportedMethodsText('mobile', translate);

  return (
    <MobileScreenContainer testID="value-providers-screen">
      <View style={styles.page}>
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
            errorKey="boosts_agreement.load_error"
            onRetry={() => {
              setReloadKey((current) => current + 1);
            }}
            testID="value-for-value-agreement-error"
          />
        ) : null}
        {view === 'agreement' ? (
          <View style={styles.statusBlock} testID="value-for-value-agreement">
            <Text style={styles.primary} testID="value-for-value-intro">
              {t('boosts_agreement.intro')}
            </Text>
            <Text style={styles.primary} testID="value-for-value-supported">
              {t('boosts_agreement.supported', { methods: supportedMethods })}
            </Text>
            <Text style={styles.primary} testID="value-for-value-agreement-status">
              {t('boosts_agreement.stopped')}
            </Text>
            <FormActions
              actions={[
                {
                  label: t('boosts_agreement.open'),
                  onPress: openAgreement,
                  testID: 'value-for-value-agreement-review',
                  variant: 'secondary',
                },
              ]}
            />
          </View>
        ) : null}
        {view === 'wallets' ? (
          <Text style={styles.primary} testID="value-for-value-agreement-status">
            {t('value.payment_methods.agreement.accepted')}{' '}
            <Text
              accessibilityRole="link"
              onPress={openAgreement}
              style={styles.agreementLink}
              testID="value-for-value-agreement-link"
            >
              {t('boosts_agreement.open')}
            </Text>
          </Text>
        ) : null}
        {view === 'wallets' || (view === 'agreement' && showRemoveOnly) ? (
          <>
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
                      preferencesReady={preferencesReady}
                      prefs={prefs}
                      rail={rail}
                      screenFocused={screenFocused}
                      setupAllowed={setupAllowed}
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
