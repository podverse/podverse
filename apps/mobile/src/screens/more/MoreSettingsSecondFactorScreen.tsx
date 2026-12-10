import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, View } from 'react-native';

import { getErrorResponseStatus } from '@podverse/helpers/error';

import { useAuth } from '../../auth/AuthProvider';
import { requestWithMobileAuthRefresh } from '../../auth/authRequestWithRefresh';
import { FormActions, TextField } from '../../components/form';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { AuthAwareLoadState } from '../../components/state/AuthAwareLoadState';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { LoadingSection } from '../../components/state/LoadingSection';
import { getMobileConfig } from '../../config';
import { bindTranslate } from '../../i18n/bindTranslate';
import { OFFLINE_UNAVAILABLE_MESSAGE_KEY } from '../../lib/offlineModeViews';
import { handleRateLimitMessage } from '../../lib/rateLimit/handleRateLimitMessage';
import { useOfflineMode } from '../../prefs/offlineMode';
import { formActionsTopGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

const QR_EDGE = 220;

type LoadState = 'loading' | 'ready' | 'error';
type SecondFactorMode = 'optional' | 'required';

export function MoreSettingsSecondFactorScreen() {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { enabled: offlineModeEnabled } = useOfflineMode();
  const { isE2e } = getMobileConfig();
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [mode, setMode] = useState<SecondFactorMode | null>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [manualKey, setManualKey] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        actions: {
          marginTop: formActionsTopGap(tokens.spacing),
        },
        body: {
          gap: tokens.spacing.md,
        },
        codeBlock: {
          ...typography.prose,
          color: themeStyles.textPrimary.color,
        },
        description: {
          ...typography.prose,
          color: themeStyles.textPrimary.color,
        },
        error: {
          ...typography.body,
          color: tokens.text.danger,
        },
        notice: {
          ...typography.body,
          color: themeStyles.textPrimary.color,
        },
        qr: {
          height: QR_EDGE,
          width: QR_EDGE,
        },
      }),
    [themeStyles, tokens]
  );

  useEffect(() => {
    if (status !== 'authenticated' || offlineModeEnabled) {
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoadState('loading');
      setError(null);
      try {
        const result = await requestWithMobileAuthRefresh(
          { accessToken, clearSession, refreshToken, setTokens },
          (api) => api.reqAuthSecondFactorStatus()
        );
        if (cancelled) {
          return;
        }
        setMode(result.mode);
        setEnrolled(result.enrolled);
        setLoadState('ready');
      } catch (loadError: unknown) {
        if (cancelled || getErrorResponseStatus(loadError) === 401) {
          return;
        }
        setError(t('authentication.second_factor_action_error'));
        setLoadState('error');
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [
    accessToken,
    clearSession,
    offlineModeEnabled,
    refreshToken,
    reloadKey,
    setTokens,
    status,
    t,
  ]);

  const runAction = async (action: 'begin' | 'confirm' | 'disable') => {
    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    setIsSubmitting(true);
    setError(null);
    try {
      if (action === 'begin') {
        const started = await requestWithMobileAuthRefresh(
          { accessToken, clearSession, refreshToken, setTokens },
          (api) => api.reqAuthSecondFactorEnroll()
        );
        setManualKey(typeof started.manualKey === 'string' ? started.manualKey : null);
        setQrDataUrl(typeof started.qrDataUrl === 'string' ? started.qrDataUrl : null);
        setBackupCodes(null);
        setNotice(null);
        return;
      }
      if (action === 'confirm') {
        const confirmed = await requestWithMobileAuthRefresh(
          { accessToken, clearSession, refreshToken, setTokens },
          (api) => api.reqAuthSecondFactorEnrollConfirm({ code })
        );
        setBackupCodes(confirmed.backupCodes ?? null);
        setEnrolled(true);
        setManualKey(null);
        setQrDataUrl(null);
        setCode('');
        setNotice(null);
        return;
      }
      await requestWithMobileAuthRefresh(
        { accessToken, clearSession, refreshToken, setTokens },
        (api) => api.reqAuthSecondFactorDisable({ password, code })
      );
      setEnrolled(false);
      setBackupCodes(null);
      setPassword('');
      setCode('');
      setNotice(t('authentication.second_factor_removed'));
    } catch (actionError: unknown) {
      if (getErrorResponseStatus(actionError) === 401) {
        return;
      }
      const rateLimitText = handleRateLimitMessage(actionError, bindTranslate(t));
      setError(rateLimitText ?? t('authentication.second_factor_action_error'));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (status !== 'authenticated') {
    return (
      <MobileScreenContainer testID="second-factor-settings">
        <AuthAwareLoadState
          authMessageKey="authentication.login_required"
          emptyTestID="second-factor-login-required"
          errorKey={null}
          isLoading={false}
          onRetry={() => undefined}
          showAuthRequired
        />
      </MobileScreenContainer>
    );
  }

  if (offlineModeEnabled) {
    return (
      <MobileScreenContainer testID="second-factor-settings">
        <ListEmpty messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY} testID="second-factor-offline" />
      </MobileScreenContainer>
    );
  }

  const explanation =
    manualKey !== null
      ? t('authentication.second_factor_setup_help')
      : enrolled
        ? t('authentication.second_factor_on')
        : t('authentication.second_factor_intro');
  const showDisable = enrolled && mode === 'optional' && manualKey === null;
  const showCodeField = manualKey !== null || showDisable;
  const action =
    manualKey !== null ? 'confirm' : showDisable ? 'disable' : enrolled ? null : 'begin';
  const actionDisabled =
    action === 'confirm'
      ? code.trim() === ''
      : action === 'disable'
        ? password.trim() === '' || code.trim() === ''
        : false;

  return (
    <MobileScreenContainer automaticallyAdjustKeyboardInsets testID="second-factor-settings">
      {loadState === 'loading' ? <LoadingSection testID="second-factor-loading" /> : null}
      {loadState === 'error' ? (
        <ListError
          messageKey="authentication.second_factor_action_error"
          onRetry={() => {
            setReloadKey((value) => value + 1);
          }}
          testID="second-factor-load-error"
        />
      ) : null}
      {loadState === 'ready' ? (
        <>
          <View style={styles.body}>
            <Text style={styles.description} testID="second-factor-explanation">
              {explanation}
            </Text>
            {qrDataUrl !== null ? (
              <Image
                accessibilityElementsHidden
                accessibilityIgnoresInvertColors
                accessible={false}
                importantForAccessibility="no"
                source={{ uri: qrDataUrl }}
                style={styles.qr}
              />
            ) : null}
            {manualKey !== null ? (
              <Text selectable style={styles.codeBlock} testID="second-factor-manual-key">
                {manualKey}
              </Text>
            ) : null}
            {backupCodes !== null ? (
              <>
                <Text style={styles.description}>
                  {t('authentication.second_factor_backup_help')}
                </Text>
                <Text selectable style={styles.codeBlock} testID="second-factor-backup-codes">
                  {backupCodes.join('\n')}
                </Text>
              </>
            ) : null}
            {showDisable ? (
              <TextField
                accessibilityLabel={t('authentication.password')}
                autoCapitalize="none"
                autoComplete={isE2e ? 'off' : 'current-password'}
                autoCorrect={false}
                eyebrow={t('authentication.password')}
                onChangeText={setPassword}
                placeholder={t('authentication.password_hint')}
                secureTextEntry={!isE2e}
                testID="second-factor-password"
                textContentType={isE2e ? 'none' : 'password'}
                value={password}
              />
            ) : null}
            {showCodeField ? (
              <TextField
                accessibilityLabel={t('authentication.second_factor_code')}
                autoCapitalize="none"
                autoCorrect={false}
                eyebrow={t('authentication.second_factor_code')}
                onChangeText={setCode}
                placeholder={t('authentication.second_factor_code_help')}
                testID="second-factor-code"
                value={code}
              />
            ) : null}
            {notice !== null ? (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.notice}
                testID="second-factor-notice"
              >
                {notice}
              </Text>
            ) : null}
            {error !== null ? (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.error}
                testID="second-factor-error"
              >
                {error}
              </Text>
            ) : null}
          </View>
          {action !== null ? (
            <FormActions
              actions={[
                {
                  disabled: actionDisabled,
                  label:
                    action === 'begin'
                      ? t('authentication.second_factor_enable')
                      : action === 'confirm'
                        ? t('authentication.second_factor_confirm')
                        : t('authentication.second_factor_disable'),
                  loading: isSubmitting,
                  onPress: () => {
                    void runAction(action);
                  },
                  testID:
                    action === 'begin'
                      ? 'second-factor-enable'
                      : action === 'confirm'
                        ? 'second-factor-confirm'
                        : 'second-factor-disable',
                  variant: action === 'disable' ? 'secondary' : 'primary',
                },
              ]}
              style={styles.actions}
            />
          ) : null}
        </>
      ) : null}
    </MobileScreenContainer>
  );
}
