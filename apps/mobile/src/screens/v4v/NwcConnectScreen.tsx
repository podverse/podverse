import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { AppState, StyleSheet, Text, View } from 'react-native';

import type { NwcConnectFailure } from '@podverse/v4v-btc-ln';
import type { BoostPaymentMethodState, BoostPaymentReconnectReason } from '@podverse/v4v-helpers';

import { useAuthPrompt } from '../../auth/AuthPromptContext';
import { useAuth } from '../../auth/AuthProvider';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { FormActions, TextField } from '../../components/form';
import { Card } from '../../components/primitives';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { CallToActionSection } from '../../components/state/CallToActionSection';
import { LoadingSection } from '../../components/state/LoadingSection';
import { getMobileConfig } from '../../config';
import { formActionsTopGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { getMobileNwcController } from '../../v4v/nwc/nwcController';
import {
  clearClipboardAfterPastedConnection,
  NWC_CONNECT_PASTE_FIELD_PROPS,
  type NwcPasteFieldEvent,
  nwcPasteFieldEventClears,
  reduceNwcPasteField,
} from './nwcConnectPasteField';

const DISABLED_STATE: BoostPaymentMethodState = { status: 'checking' };

const subscribeIdle = (): (() => void) => () => {};

const getDisabledState = (): BoostPaymentMethodState => DISABLED_STATE;

type BusyAction = 'hub' | 'paste' | 'wallet';

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    actions: {
      marginTop: formActionsTopGap(tokens.spacing),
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

const failureSentence = (failure: NwcConnectFailure, t: (key: string) => string): string => {
  switch (failure) {
    case 'invalid':
      return t('value.nwc.invalid');
    case 'timed_out':
      return t('value.nwc.timed_out');
    case 'unavailable':
      return t('value.nwc.unavailable');
    case 'encryption_unsupported':
      return t('value.nwc.encryption_unsupported');
    case 'failed':
      return t('value.nwc.failed');
    case 'conflict':
      return t('value.nwc.conflict');
    default: {
      const unexpected: never = failure;
      return unexpected;
    }
  }
};

const reconnectSentence = (
  reason: BoostPaymentReconnectReason,
  t: (key: string) => string
): string => {
  switch (reason) {
    case 'revoked':
      return t('value.nwc.revoked');
    case 'expired':
      return t('value.nwc.expired');
    case 'budget_exhausted':
      return t('value.nwc.budget_exhausted');
    case 'permission_denied':
      return t('value.nwc.permission_denied');
    case 'credential_unreadable':
      return t('value.nwc.credential_unreadable');
    default: {
      const unexpected: never = reason;
      return unexpected;
    }
  }
};

export function NwcConnectScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { status } = useAuth();
  const { onRequestLogin } = useAuthPrompt();
  const v4vEnabled = getMobileConfig().isV4vEnabled;
  const signedIn = status === 'authenticated';
  const walletActive = v4vEnabled && signedIn;
  const state = useSyncExternalStore(
    walletActive ? getMobileNwcController().subscribe : subscribeIdle,
    walletActive ? getMobileNwcController().getState : getDisabledState
  );
  const [paste, setPaste] = useState('');
  const [busyAction, setBusyAction] = useState<BusyAction | null>(null);
  const [disconnectVisible, setDisconnectVisible] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const connectInFlight = useRef(false);
  const disconnectInFlight = useRef(false);
  const pasteInputRef = useRef<TextInputInstance | null>(null);

  const applyPasteEvent = useCallback((event: NwcPasteFieldEvent) => {
    if (nwcPasteFieldEventClears(event)) {
      pasteInputRef.current?.clear();
    }
    setPaste((current) => reduceNwcPasteField(current, event));
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        applyPasteEvent({ kind: 'focus-lost' });
      };
    }, [applyPasteEvent])
  );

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

  if (!v4vEnabled) {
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

  const failure = getMobileNwcController().lastConnectFailure();
  const errorParts: string[] = [];
  if (state.status === 'needs_reconnect') {
    errorParts.push(reconnectSentence(state.reason, t));
  }
  if (failure !== null) {
    errorParts.push(failureSentence(failure, t));
  }
  const errorText = errorParts.length === 0 ? null : errorParts.join(' ');
  const connecting = state.status === 'connecting' || busyAction !== null;

  if (state.status === 'connected') {
    const balanceText =
      state.balance === null
        ? t('value.nwc.balance_unavailable')
        : t('value.nwc.balance_sats', { count: state.balance.amount });
    const addressText = state.address ?? t('value.nwc.no_lightning_address');
    const walletName = state.displayName;
    const pubkeyPreview = getMobileNwcController().connectedWalletPubkeyPreview();

    return (
      <MobileScreenContainer testID="nwc-connect-screen">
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
      <View style={styles.stack}>
        <Text style={styles.sentence}>{t('value.nwc.budget_request')}</Text>
        {state.status === 'connecting' ? (
          <Text style={styles.sentence}>{t('value.nwc.waiting')}</Text>
        ) : null}
        {errorText !== null ? (
          <Text accessibilityLiveRegion="polite" style={styles.error} testID="nwc-connect-error">
            {errorText}
          </Text>
        ) : null}
        <FormActions
          actions={[
            {
              label:
                state.status === 'needs_reconnect'
                  ? t('value.nwc.reconnect')
                  : t('value.nwc.connect'),
              loading: connecting,
              onPress: () => {
                runConnect('wallet', () => getMobileNwcController().connect());
              },
              testID: 'nwc-connect-wallet',
            },
          ]}
        />
        <TextField
          {...NWC_CONNECT_PASTE_FIELD_PROPS}
          accessibilityLabel={pasteLabel}
          eyebrow={pasteLabel}
          inputRef={pasteInputRef}
          onChangeText={(value) => {
            applyPasteEvent({ kind: 'edit', value });
          }}
          placeholder={t('value.nwc.paste_placeholder')}
          testID="nwc-connect-paste"
          value={paste}
        />
        <FormActions
          actions={[
            {
              label: t('value.nwc.paste_action'),
              loading: connecting,
              onPress: () => {
                const pasted = paste;
                runConnect('paste', () => getMobileNwcController().connectWithUri(pasted), pasted);
              },
              testID: 'nwc-connect-paste-submit',
            },
          ]}
        />
        <FormActions
          actions={[
            {
              label: t('value.nwc.hub'),
              loading: connecting,
              onPress: () => {
                runConnect('hub', () => getMobileNwcController().openAlbyHub());
              },
              testID: 'nwc-connect-hub',
            },
          ]}
        />
      </View>
      {dialog}
    </MobileScreenContainer>
  );
}
