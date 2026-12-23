import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { AppState, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useAuthPrompt } from '../../auth/AuthPromptContext';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { FormActions, TextField } from '../../components/form';
import { Card } from '../../components/primitives';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { SectionCard } from '../../components/section/SectionCard';
import { CallToActionSection } from '../../components/state/CallToActionSection';
import { LoadingSection } from '../../components/state/LoadingSection';
import { RetryableError } from '../../components/state/RetryableError';
import { getMobileNodeEnvFromEnv } from '../../config/env';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import { formActionsTopGap, settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { nwcConnectedBalanceText, nwcWalletRefreshOptions } from '../../v4v/nwc/nwcBalanceRefresh';
import { nwcFailureSentence, nwcReconnectSentence } from '../../v4v/nwc/nwcConnectMessages';
import { getMobileNwcController } from '../../v4v/nwc/nwcController';
import { useNwcBalanceWhileShown } from '../../v4v/nwc/useNwcBalanceWhileShown';
import { useNwcConnectGate } from '../../v4v/nwc/useNwcConnectGate';
import {
  clearClipboardAfterPastedConnection,
  isNwcConnectionLink,
  NWC_CONNECT_PASTE_FIELD_PROPS,
  type NwcPasteFieldEvent,
  nwcPasteFieldEventClears,
  reduceNwcPasteField,
} from './nwcConnectPasteField';

type BusyAction = 'paste' | 'wallet';

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    actions: {
      marginTop: formActionsTopGap(tokens.spacing),
    },
    group: {
      marginTop: 0,
    },
    groups: {
      gap: settingsCardGap(tokens.spacing),
    },
    divider: {
      borderTopColor: themeStyles.border.borderColor,
      borderTopWidth: 1,
    },
    error: {
      ...typography.body,
      color: tokens.text.danger,
    },
    label: {
      ...typography.subheading,
      color: themeStyles.textPrimary.color,
    },
    sentence: {
      ...typography.prose,
      color: themeStyles.textPrimary.color,
    },
    stack: {
      gap: settingsCardInnerGap(tokens.spacing),
    },
    value: {
      ...typography.prose,
      color: themeStyles.textPrimary.color,
    },
  });

type NwcConnectNavigation = NativeStackNavigationProp<MoreStackParamList>;

export function NwcConnectScreen() {
  const { t } = useTranslation();
  const { styles: themeStyles } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<NwcConnectNavigation>();
  const { onRequestLogin } = useAuthPrompt();
  const { nwcRailOn, signedIn, state, gate, agreementError, reloadAgreement } = useNwcConnectGate();
  const [paste, setPaste] = useState('');
  const [busyAction, setBusyAction] = useState<BusyAction | null>(null);
  const [disconnectVisible, setDisconnectVisible] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const connectInFlight = useRef(false);
  const disconnectInFlight = useRef(false);
  const pasteInputRef = useRef<TextInputInstance | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [screenFocused, setScreenFocused] = useState(false);

  const onRefreshBalance = useCallback(() => {
    setIsRefreshing(true);
    void getMobileNwcController()
      .refresh(nwcWalletRefreshOptions('pull'))
      .finally(() => {
        setIsRefreshing(false);
      });
  }, []);

  const applyPasteEvent = useCallback((event: NwcPasteFieldEvent) => {
    if (nwcPasteFieldEventClears(event)) {
      pasteInputRef.current?.clear();
    }
    setPaste((current) => reduceNwcPasteField(current, event));
  }, []);

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      return () => {
        setScreenFocused(false);
        applyPasteEvent({ kind: 'focus-lost' });
      };
    }, [applyPasteEvent])
  );

  useNwcBalanceWhileShown(screenFocused && nwcRailOn && signedIn && state.status === 'connected');

  useEffect(() => {
    return () => {
      applyPasteEvent({ kind: 'unmount' });
    };
  }, [applyPasteEvent]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      applyPasteEvent({ kind: 'app-state', nextState });
    });
    return () => {
      subscription.remove();
    };
  }, [applyPasteEvent]);

  const runConnect = (
    action: BusyAction,
    start: () => Promise<unknown>,
    pastedConnection?: string
  ): void => {
    if (connectInFlight.current || state.status === 'connecting') {
      return;
    }
    connectInFlight.current = true;
    setBusyAction(action);
    void Promise.resolve()
      .then(start)
      .then((result) => {
        if (action !== 'paste' || pastedConnection === undefined) {
          return;
        }
        return clearClipboardAfterPastedConnection(
          result,
          pastedConnection,
          () => Clipboard.getStringAsync(),
          () => Clipboard.setStringAsync('')
        );
      })
      .finally(() => {
        connectInFlight.current = false;
        setBusyAction(null);
        if (action === 'paste') {
          applyPasteEvent({ kind: 'paste-settled' });
        }
      });
  };

  const onConfirmDisconnect = (): void => {
    if (disconnectInFlight.current) {
      return;
    }
    disconnectInFlight.current = true;
    setIsDisconnecting(true);
    void getMobileNwcController()
      .disconnect()
      .finally(() => {
        disconnectInFlight.current = false;
        setIsDisconnecting(false);
        setDisconnectVisible(false);
      });
  };

  const dialog = (
    <ConfirmDialog
      body={t('value.nwc.disconnect_confirm')}
      cancelLabel={t('misc.cancel')}
      cancelTestID="nwc-connect-disconnect-cancel"
      confirmLabel={t('value.nwc.disconnect')}
      confirmLoading={isDisconnecting}
      confirmTestID="nwc-connect-disconnect-confirm"
      confirmVariant="danger"
      onCancel={() => {
        setDisconnectVisible(false);
      }}
      onConfirm={onConfirmDisconnect}
      testID="nwc-connect-disconnect-dialog"
      title={t('value.nwc.disconnect_title')}
      visible={disconnectVisible}
    />
  );

  if (!nwcRailOn) {
    return (
      <MobileScreenContainer testID="nwc-connect-screen">
        <Text style={styles.sentence}>{t('value.nwc.build_unavailable')}</Text>
      </MobileScreenContainer>
    );
  }

  if (!signedIn) {
    return (
      <MobileScreenContainer testID="nwc-connect-screen">
        <CallToActionSection
          actionLabelKey="authentication.login"
          messageKey="authentication.login_required"
          onAction={onRequestLogin}
          testID="nwc-connect-sign-in"
        />
      </MobileScreenContainer>
    );
  }

  if (state.status === 'checking') {
    return (
      <MobileScreenContainer testID="nwc-connect-screen">
        <LoadingSection />
      </MobileScreenContainer>
    );
  }

  if (agreementError) {
    if (state.status !== 'connected') {
      return (
        <MobileScreenContainer testID="nwc-connect-screen">
          <RetryableError
            errorKey="boosts_agreement.load_error"
            onRetry={reloadAgreement}
            testID="nwc-connect-agreement-error"
          />
        </MobileScreenContainer>
      );
    }
  }

  if (gate === 'loading') {
    return (
      <MobileScreenContainer testID="nwc-connect-screen">
        <LoadingSection />
      </MobileScreenContainer>
    );
  }

  if (gate === 'agreement') {
    return (
      <MobileScreenContainer testID="nwc-connect-screen">
        <View style={styles.stack} testID="nwc-connect-agreement">
          <Text style={styles.sentence}>{t('boosts_agreement.stopped')}</Text>
          <FormActions
            actions={[
              {
                label: t('boosts_agreement.open'),
                onPress: () => {
                  navigation.navigate(MORE_STACK_ROUTES.MoreBoostsAgreement);
                },
                testID: 'nwc-connect-agreement-open',
                variant: 'secondary',
              },
            ]}
          />
        </View>
      </MobileScreenContainer>
    );
  }

  const failure = getMobileNwcController().lastConnectFailure();
  const errorParts: string[] = [];
  if (state.status === 'needs_reconnect') {
    errorParts.push(nwcReconnectSentence(state.reason, t));
  }
  const pasteIsLink = isNwcConnectionLink(paste, getMobileNodeEnvFromEnv() !== 'production');
  const pasteInvalid = paste.trim() !== '' && !pasteIsLink;
  if (failure !== null && !(failure === 'invalid' && pasteInvalid)) {
    errorParts.push(nwcFailureSentence(failure, t));
  }
  const errorText = errorParts.length === 0 ? null : errorParts.join(' ');
  const waiting = state.status === 'connecting' || busyAction !== null;
  const connectAction = (
    action: BusyAction,
    label: string,
    onPress: () => void,
    testID: string
  ) => ({
    disabled: (waiting && busyAction !== action) || (action === 'paste' && !pasteIsLink),
    label,
    loading: busyAction === action,
    onPress,
    testID,
    variant: 'secondary' as const,
  });

  if (state.status === 'connected') {
    const balanceText =
      nwcConnectedBalanceText(state, t('value.nwc.balance_unavailable'), (count) =>
        t('value.nwc.balance_sats', { count })
      ) ?? t('value.nwc.balance_unavailable');
    const addressText = state.address ?? t('value.nwc.no_lightning_address');
    const walletName = state.displayName;
    const pubkeyPreview = getMobileNwcController().connectedWalletPubkeyPreview();

    const refreshControl = (
      <RefreshControl
        onRefresh={onRefreshBalance}
        refreshing={isRefreshing}
        tintColor={themeStyles.buttonPrimary.backgroundColor}
      />
    );

    return (
      <MobileScreenContainer refreshControl={refreshControl} testID="nwc-connect-screen">
        <Card>
          <View style={styles.stack}>
            {errorText !== null ? (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.error}
                testID="nwc-connect-error"
              >
                {errorText}
              </Text>
            ) : null}
            <Text style={styles.sentence}>{t('value.nwc.status_connected')}</Text>
            {walletName !== null && walletName !== '' ? (
              <>
                <Text style={styles.label}>{t('value.nwc.wallet')}</Text>
                <Text style={styles.value} testID="nwc-connect-wallet-name">
                  {walletName}
                </Text>
              </>
            ) : null}
            <Text style={styles.label}>{t('value.nwc.balance')}</Text>
            <Text style={styles.value}>{balanceText}</Text>
            <Text style={styles.label}>{t('value.nwc.lightning_address')}</Text>
            <Text style={styles.value}>{addressText}</Text>
            {pubkeyPreview !== null ? (
              <>
                <Text style={styles.label}>{t('value.nwc.public_key')}</Text>
                <Text style={styles.value} testID="nwc-connect-public-key">
                  {pubkeyPreview}
                </Text>
              </>
            ) : null}
          </View>
        </Card>
        <FormActions
          actions={[
            {
              label: t('value.nwc.disconnect'),
              onPress: () => {
                setDisconnectVisible(true);
              },
              testID: 'nwc-connect-disconnect',
              variant: 'danger',
            },
          ]}
          style={styles.actions}
        />
        {dialog}
      </MobileScreenContainer>
    );
  }

  const pasteLabel = t('value.nwc.paste_label');

  return (
    <MobileScreenContainer testID="nwc-connect-screen">
      <View style={styles.groups}>
        <View style={styles.stack}>
          <Text style={styles.sentence} testID="nwc-connect-intro">
            {t('value.nwc.intro')}
          </Text>
          {state.status === 'connecting' ? (
            <Text style={styles.sentence}>{t('value.nwc.waiting')}</Text>
          ) : null}
          {errorText !== null ? (
            <Text accessibilityLiveRegion="polite" style={styles.error} testID="nwc-connect-error">
              {errorText}
            </Text>
          ) : null}
        </View>
        <SectionCard
          heading={t('value.nwc.app_heading')}
          style={styles.group}
          testID="nwc-connect-option-app"
        >
          <View style={styles.stack}>
            <Text style={styles.sentence}>{t('value.nwc.app_body')}</Text>
            <FormActions
              actions={[
                connectAction(
                  'wallet',
                  state.status === 'needs_reconnect'
                    ? t('value.nwc.reconnect')
                    : t('value.nwc.connect'),
                  () => {
                    runConnect('wallet', () => getMobileNwcController().connect());
                  },
                  'nwc-connect-wallet'
                ),
              ]}
            />
          </View>
        </SectionCard>
        <SectionCard
          heading={t('value.nwc.paste_heading')}
          style={styles.group}
          testID="nwc-connect-option-paste"
        >
          <View style={styles.stack}>
            <Text style={styles.sentence}>{t('value.nwc.paste_body')}</Text>
            <TextField
              {...NWC_CONNECT_PASTE_FIELD_PROPS}
              accessibilityLabel={pasteLabel}
              eyebrow={pasteLabel}
              inputRef={pasteInputRef}
              onChangeText={(value) => {
                applyPasteEvent({ kind: 'edit', value });
              }}
              invalid={pasteInvalid}
              placeholder={t('value.nwc.paste_placeholder')}
              testID="nwc-connect-paste"
              value={paste}
            />
            {pasteInvalid ? (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.error}
                testID="nwc-connect-paste-error"
              >
                {t('value.nwc.invalid')}
              </Text>
            ) : null}
            <FormActions
              actions={[
                connectAction(
                  'paste',
                  t('value.nwc.paste_action'),
                  () => {
                    const pasted = paste;
                    runConnect(
                      'paste',
                      () => getMobileNwcController().connectWithUri(pasted),
                      pasted
                    );
                  },
                  'nwc-connect-paste-submit'
                ),
              ]}
            />
          </View>
        </SectionCard>
        <View style={styles.divider} testID="nwc-connect-hub-divider" />
        <SectionCard
          heading={t('value.nwc.hub_heading')}
          style={styles.group}
          testID="nwc-connect-option-hub"
        >
          <View style={styles.stack}>
            <Text style={styles.sentence}>{t('value.nwc.hub_body')}</Text>
            <FormActions
              actions={[
                {
                  disabled: waiting,
                  label: t('value.nwc.hub_connect'),
                  onPress: () => {
                    navigation.navigate(MORE_STACK_ROUTES.MoreNwcAlbyHubConnect);
                  },
                  testID: 'nwc-connect-hub',
                  variant: 'secondary',
                },
              ]}
            />
          </View>
        </SectionCard>
      </View>
      {dialog}
    </MobileScreenContainer>
  );
}
