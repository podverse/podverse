import { StackActions, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { useAuthPrompt } from '../../auth/AuthPromptContext';
import { FormActions } from '../../components/form';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { CallToActionSection } from '../../components/state/CallToActionSection';
import { LoadingSection } from '../../components/state/LoadingSection';
import { LoadingStatus } from '../../components/state/LoadingStatus';
import { RetryableError } from '../../components/state/RetryableError';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import { formActionsTopGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import {
  formatNwcApprovalCountdown,
  NWC_APPROVAL_TIMEOUT_MINUTES,
  nwcApprovalRemainingMs,
} from '../../v4v/nwc/nwcApprovalCountdown';
import { nwcFailureSentence, nwcReconnectSentence } from '../../v4v/nwc/nwcConnectMessages';
import { getMobileNwcController } from '../../v4v/nwc/nwcController';
import { useNwcConnectGate } from '../../v4v/nwc/useNwcConnectGate';

type AlbyHubConnectNavigation = NativeStackNavigationProp<MoreStackParamList>;

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    actions: {
      marginTop: formActionsTopGap(tokens.spacing),
    },
    body: {
      gap: tokens.spacing.md,
    },
    error: {
      ...typography.body,
      color: tokens.text.danger,
    },
    sentence: {
      ...typography.prose,
      color: themeStyles.textPrimary.color,
    },
  });

export function NwcAlbyHubConnectScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<AlbyHubConnectNavigation>();
  const { onRequestLogin } = useAuthPrompt();
  const { nwcRailOn, signedIn, state, gate, agreementError, reloadAgreement } = useNwcConnectGate();
  const [starting, setStarting] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const mountedRef = useRef(true);
  const navigatedRef = useRef(false);

  const waiting = starting || state.status === 'connecting';
  const waitingRef = useRef(waiting);
  waitingRef.current = waiting;

  const leaveToSetup = useCallback(() => {
    if (navigatedRef.current) {
      return;
    }
    navigatedRef.current = true;
    navigation.dispatch(StackActions.popTo(MORE_STACK_ROUTES.MoreNwcConnect));
  }, [navigation]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (waitingRef.current) {
        void getMobileNwcController().cancelConnect();
      }
    };
  }, []);

  useEffect(() => {
    if (state.status === 'connected' || gate === 'disconnect') {
      leaveToSetup();
    }
  }, [gate, leaveToSetup, state.status]);

  useEffect(() => {
    if (!waiting) {
      return;
    }
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setNowMs(Date.now());
      }
    });
    return () => {
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [waiting]);

  const onOpenAlbyHub = (): void => {
    if (starting || state.status === 'connecting' || cancelling) {
      return;
    }
    setAttempted(true);
    setStarting(true);
    void getMobileNwcController()
      .openAlbyHub()
      .catch(() => undefined)
      .finally(() => {
        if (mountedRef.current) {
          setStarting(false);
        }
      });
  };

  const onCancel = (): void => {
    if (cancelling) {
      return;
    }
    if (!waiting) {
      leaveToSetup();
      return;
    }
    setCancelling(true);
    void getMobileNwcController()
      .cancelConnect()
      .finally(() => {
        if (!mountedRef.current) {
          return;
        }
        setCancelling(false);
        leaveToSetup();
      });
  };

  if (!nwcRailOn) {
    return (
      <MobileScreenContainer testID="nwc-albyhub-connect-screen">
        <Text style={styles.sentence}>{t('value.nwc.build_unavailable')}</Text>
      </MobileScreenContainer>
    );
  }

  if (!signedIn) {
    return (
      <MobileScreenContainer testID="nwc-albyhub-connect-screen">
        <CallToActionSection
          actionLabelKey="authentication.login"
          messageKey="authentication.login_required"
          onAction={onRequestLogin}
          testID="nwc-albyhub-sign-in"
        />
      </MobileScreenContainer>
    );
  }

  if (state.status === 'connected' || gate === 'disconnect') {
    return (
      <MobileScreenContainer testID="nwc-albyhub-connect-screen">
        <LoadingSection />
      </MobileScreenContainer>
    );
  }

  if (agreementError) {
    return (
      <MobileScreenContainer testID="nwc-albyhub-connect-screen">
        <RetryableError
          errorKey="boosts_agreement.load_error"
          onRetry={reloadAgreement}
          testID="nwc-albyhub-agreement-error"
        />
      </MobileScreenContainer>
    );
  }

  if (gate === 'loading' || state.status === 'checking') {
    return (
      <MobileScreenContainer testID="nwc-albyhub-connect-screen">
        <LoadingSection />
      </MobileScreenContainer>
    );
  }

  if (gate === 'agreement') {
    return (
      <MobileScreenContainer testID="nwc-albyhub-connect-screen">
        <View style={styles.body} testID="nwc-albyhub-agreement">
          <Text style={styles.sentence}>{t('boosts_agreement.stopped')}</Text>
          <FormActions
            actions={[
              {
                label: t('boosts_agreement.open'),
                onPress: () => {
                  navigation.navigate(MORE_STACK_ROUTES.MoreBoostsAgreement);
                },
                testID: 'nwc-albyhub-agreement-open',
                variant: 'secondary',
              },
            ]}
            style={styles.actions}
          />
        </View>
      </MobileScreenContainer>
    );
  }

  const failure = attempted && !waiting ? getMobileNwcController().lastConnectFailure() : null;
  const errorParts: string[] = [];
  if (state.status === 'needs_reconnect') {
    errorParts.push(nwcReconnectSentence(state.reason, t));
  }
  if (failure !== null) {
    errorParts.push(nwcFailureSentence(failure, t));
  }
  const errorText = errorParts.length === 0 ? null : errorParts.join(' ');

  if (waiting) {
    const startedAtMs = getMobileNwcController().approvalStartedAtMs();
    const timerText =
      startedAtMs === null
        ? null
        : t('value.nwc.albyhub_time_remaining', {
            time: formatNwcApprovalCountdown(nwcApprovalRemainingMs(startedAtMs, nowMs)),
          });
    return (
      <MobileScreenContainer testID="nwc-albyhub-connect-screen">
        <View style={styles.body}>
          <LoadingStatus
            detail={timerText}
            label={t('value.nwc.albyhub_waiting')}
            testID="nwc-albyhub-waiting"
          />
          <Text style={styles.sentence}>{t('value.nwc.albyhub_return')}</Text>
        </View>
        <FormActions
          actions={[
            {
              disabled: cancelling,
              label: t('misc.cancel'),
              loading: cancelling,
              onPress: onCancel,
              testID: 'nwc-albyhub-cancel',
              variant: 'secondary',
            },
          ]}
          style={styles.actions}
        />
      </MobileScreenContainer>
    );
  }

  return (
    <MobileScreenContainer testID="nwc-albyhub-connect-screen">
      <View style={styles.body}>
        <Text style={styles.sentence} testID="nwc-albyhub-intro">
          {t('value.nwc.albyhub_intro')}
        </Text>
        <Text style={styles.sentence} testID="nwc-albyhub-time-limit">
          {t('value.nwc.albyhub_time_limit', { minutes: NWC_APPROVAL_TIMEOUT_MINUTES })}
        </Text>
        <Text style={styles.sentence}>{t('value.nwc.albyhub_return')}</Text>
        {errorText !== null ? (
          <Text accessibilityLiveRegion="polite" style={styles.error} testID="nwc-albyhub-error">
            {errorText}
          </Text>
        ) : null}
      </View>
      <FormActions
        actions={[
          {
            disabled: cancelling,
            label: t('misc.cancel'),
            onPress: onCancel,
            testID: 'nwc-albyhub-cancel',
            variant: 'secondary',
          },
          {
            label: t('value.nwc.hub'),
            onPress: onOpenAlbyHub,
            testID: 'nwc-albyhub-open',
          },
        ]}
        style={styles.actions}
      />
    </MobileScreenContainer>
  );
}
