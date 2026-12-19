import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Keyboard,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { DTOChannel, DTOItem } from '@podverse/helpers';
import { primaryListArtworkUrl } from '@podverse/helpers';
import type {
  BoostPaymentMethodKey,
  BoostPaymentMethodState,
  BoostPaymentMethodTone,
} from '@podverse/v4v-helpers';
import {
  BOOST_PAYMENT_STATE_UNAVAILABLE_HERE,
  boostFormPreviewLocked,
  boostPaymentMethodDisplay,
  boostPaymentMethodsForRail,
  boostRailDenominationKey,
  boostRailLabelKey,
  boostRailTabRecipients,
  boostRailTabRecipientTypes,
  boostSendSummary,
  buildBoostPaymentMethodRow,
  buildBoostRailTabs,
  compactBoostRecipientLabel,
  isBoostPaymentMethodRailSupported,
  isBoostRailSupported,
  lightningKeysendWarningApplies,
  preferredBoostPaymentMethodKey,
  resolveBoostRailTab,
  showBoostNameAndMessageFields,
} from '@podverse/v4v-helpers';
import type { LocalBoostDeveloperMode } from '@podverse/v4v-metaboost';
import { localBoostDeveloperNoticeKey } from '@podverse/v4v-metaboost';

import { useAuthPrompt } from '../../auth';
import { getMobileConfig } from '../../config';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import type { BoundTranslate } from '../../i18n/bindTranslate';
import { bindTranslate } from '../../i18n/bindTranslate';
import type { MobileBoostFailureCopy } from '../../lib/boost/mobileBoostFailureCopy';
import { parseBoostSatsAmount } from '../../lib/boost/mobileBoostRecipients';
import { useAccessTier } from '../../membership/useAccessTier';
import { navigateToBoostsAgreement, navigateToValueForValueSetup } from '../../navigation';
import { SlideUpDismissFrame } from '../../navigation/SlideUpDismissContent';
import { SlideUpDismissGesture } from '../../navigation/SlideUpDismissGesture';
import { playBoostSuccessHaptic } from '../../notifications/playBoostSuccessHaptic';
import {
  formActionsTopGap,
  LIST_ROW_ARTWORK_SIZE,
  screenBodyInsets,
  settingsCardInnerGap,
} from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import {
  getBoostPaymentMethodPreferences,
  subscribeBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from '../../v4v/boostPaymentMethodPreference';
import { nwcConnectedBalanceText } from '../../v4v/nwc/nwcBalanceRefresh';
import { nwcPaymentMethodAdapter } from '../../v4v/nwc/nwcController';
import { useNwcBalanceWhileShown } from '../../v4v/nwc/useNwcBalanceWhileShown';
import { ConfirmDialog } from '../feedback/ConfirmDialog';
import type { FormAction } from '../form/FormActions';
import { FormActions } from '../form/FormActions';
import { OptionChipGroup } from '../form/OptionChipGroup';
import { TextField } from '../form/TextField';
import { AppOverlay, OverlayPanel } from '../overlay';
import { Button, CoverImage } from '../primitives';
import { HeaderBarChrome } from '../screen/HeaderBarChrome';
import { KeyboardAwareScrollView } from '../screen/KeyboardAwareScrollView';
import { KeyboardAwareView } from '../screen/KeyboardAwareView';
import { LoadingSection } from '../state/LoadingSection';
import { RetryableError } from '../state/RetryableError';
import { BoostFireworks } from './BoostFireworks';
import type { BoostRecipientTableRow } from './BoostRecipientTable';
import { BoostRecipientTable } from './BoostRecipientTable';
import type { BoostSheetNotice, BoostSheetRecipientStatus } from './useBoostSheetSend';
import {
  lightningValueRecipientsForTarget,
  manualLightningRowsForTarget,
  useBoostSheetSend,
} from './useBoostSheetSend';

export type BoostSheetItem = {
  guid?: string | null;
  id_text: string;
  item_images?: DTOItem['item_images'];
  item_values?: DTOItem['item_values'];
  title?: string | null;
};

export type BoostSheetAddByRss = {
  feedIdText: string;
  feedUrl: string;
  /** Null on a channel screen. Episode, track, or live item key on an item screen and during playback. */
  itemKey: string | null;
};

export type BoostSheetTarget = {
  /** Null for directory content. Non-null means the ids below are local Add by RSS ids. */
  addByRss: BoostSheetAddByRss | null;
  channel: DTOChannel;
  item: BoostSheetItem | null;
};

type BoostSheetProps = {
  leaveForSetup: () => void;
  onClose: () => void;
  target: BoostSheetTarget | null;
};

type NoticeCopy = {
  body: string;
  button: string;
  title: string;
};

type SheetTranslate = (key: string, values?: Record<string, string | number>) => string;

type ShareRecipient = {
  address: string;
  custom_key?: string | null;
  custom_value?: string | null;
  fee?: boolean;
  id: number;
  name?: string | null;
  split: number;
  type: string;
};

const DEFAULT_AMOUNT = '1';

const failureExtra = (failure: MobileBoostFailureCopy, t: SheetTranslate): string | null => {
  switch (failure.kind) {
    case 'failed':
      return null;
    case 'invoice_timeout':
      return t('value.boost_messages.invoice_timeout');
    case 'provider_message':
      return failure.message;
  }
};

const lightningStatusCopy = (status: BoostSheetRecipientStatus, t: SheetTranslate): string => {
  const lines: string[] = [];
  switch (status.phase) {
    case 'paying':
      lines.push(t('value.boost_messages.status_paying'));
      lines.push(...status.attemptLines);
      break;
    case 'success':
      lines.push(t('value.boost_messages.status_success'));
      break;
    case 'failed':
      lines.push(t('value.boost_messages.status_failed'));
      lines.push(...status.attemptLines);
      if (status.failure !== null) {
        const extra = failureExtra(status.failure, t);
        if (extra !== null) {
          lines.push(extra);
        }
      }
      break;
  }
  return lines.join('\n');
};

const noticeCopy = (notice: BoostSheetNotice, t: SheetTranslate): NoticeCopy => {
  switch (notice.kind) {
    case 'offline':
      return {
        title: t('value.boost'),
        body: t('settings.offline_mode.unavailable'),
        button: t('misc.ok'),
      };
    case 'rate_limited': {
      // i18next selects the plural form from `count`, so pass it with the catalog name.
      const seconds = Math.ceil(notice.retryAfterMs / 1000);
      const minutes = Math.max(1, Math.ceil(notice.retryAfterMs / 60000));
      const body =
        notice.retryAfterMs <= 90000
          ? t('value.boost_messages.mint_rate_limit_wait_seconds', { count: seconds, seconds })
          : t('value.boost_messages.mint_rate_limit_wait_minutes', { count: minutes, minutes });
      return {
        title: t('value.boost_messages.mint_rate_limit_modal_title'),
        body,
        button: t('misc.ok'),
      };
    }
    case 'rate_limit_unavailable':
      return {
        title: t('value.boost_messages.mint_rate_limit_modal_title'),
        body: t('value.boost_messages.mint_rate_limit_preflight_error'),
        button: t('misc.ok'),
      };
    case 'metaboost_offline':
      return {
        title: t('value.boost_messages.mbrss_offline_modal_title'),
        body: t('value.boost_messages.mbrss_offline_modal_body'),
        button: t('value.boost_messages.mbrss_offline_continue'),
      };
    case 'sender_blocked':
      return {
        title: t('value.boost_messages.sender_blocked_modal_title'),
        body:
          notice.detail !== null && notice.detail.trim() !== ''
            ? notice.detail
            : t('value.boost_messages.sender_blocked_post_fallback'),
        button: t('value.boost_messages.sender_blocked_modal_primary'),
      };
    case 'owner_terms':
      return {
        title: t('value.boost_messages.owner_terms_not_accepted_modal_title'),
        body:
          notice.detail !== null && notice.detail.trim() !== ''
            ? notice.detail
            : t('value.boost_messages.owner_terms_not_accepted_post_fallback'),
        button: t('value.boost_messages.owner_terms_not_accepted_modal_primary'),
      };
    case 'post_failed':
      return {
        title: t('value.boost_messages.metaboost_post_failed_modal_title'),
        body:
          notice.detail !== null && notice.detail.trim() !== ''
            ? notice.detail
            : t('value.boost_messages.metaboost_post_failed_fallback'),
        button: t('value.boost_messages.metaboost_post_failed_modal_primary'),
      };
  }
};

const shareRows = (
  recipients: readonly ShareRecipient[],
  totalAmount: number
): BoostRecipientTableRow[] => {
  const totalSplit = recipients.reduce((sum, recipient) => sum + recipient.split, 0);
  return recipients.map((recipient, index) => {
    const share = totalSplit > 0 ? recipient.split / totalSplit : 0;
    return {
      address: recipient.address,
      amount: share * totalAmount,
      customKey: recipient.custom_key ?? null,
      customValue: recipient.custom_value ?? null,
      fee: recipient.fee === true,
      id: `${recipient.id}-${index}`,
      label: compactBoostRecipientLabel(recipient.name, recipient.address),
      percent: Math.round(share * 100),
      retry: null,
      split: recipient.split,
      status: null,
      type: recipient.type,
    };
  });
};

const developerNoticeText = (t: BoundTranslate, mode: LocalBoostDeveloperMode): string | null => {
  const key = localBoostDeveloperNoticeKey(mode);
  switch (key) {
    case 'developer_skip_require_wallet':
      return t('value.payment_methods.developer_skip_require_wallet');
    case 'developer_skip_skip_wallet':
      return t('value.payment_methods.developer_skip_skip_wallet');
    case null:
      return null;
  }
};

/**
 * Creator boost over the current podcast, episode, album, track, or clip.
 * Lightning pays through the selected payment method. Other rails answer when Submit is pressed.
 */
export function BoostSheet({ leaveForSetup, onClose, target }: BoostSheetProps) {
  const { t } = useTranslation();
  const { onRequestLogin } = useAuthPrompt();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const { styles: themeStyles, tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const [selectedKey, setSelectedKey] = useState('');
  const prefs = useSyncExternalStore(
    subscribeBoostPaymentMethodPreferences,
    getBoostPaymentMethodPreferences
  );
  const [preferenceError, setPreferenceError] = useState(false);
  const [amountLabelInk, setAmountLabelInk] = useState<number | null>(null);
  const [amountRowWidth, setAmountRowWidth] = useState<number | null>(null);
  const [denominationWidth, setDenominationWidth] = useState(0);
  const reduceMotion = useReduceMotion();
  const noticeCopyRef = useRef<NoticeCopy | null>(null);
  const celebratedSuccessRef = useRef(false);
  const shownSummaryRef = useRef<ReturnType<typeof boostSendSummary>>(null);
  const [fireworksVisible, setFireworksVisible] = useState(false);
  const preferenceWriteRef = useRef(false);
  const nwcState = useSyncExternalStore(
    nwcPaymentMethodAdapter.subscribe,
    nwcPaymentMethodAdapter.getState
  );

  const channelId = target?.channel.id_text ?? '';
  const itemId = target?.item?.id_text ?? '';

  useEffect(() => {
    setSelectedKey('');
    setPreferenceError(false);
  }, [channelId, itemId]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        actions: {
          marginTop: formActionsTopGap(tokens.spacing),
        },
        amountField: {
          flexGrow: 0,
          flexShrink: 1,
          minWidth: 0,
        },
        amountRow: {
          alignItems: 'center',
          flexDirection: 'row',
          gap: tokens.spacing.md,
        },
        artwork: {
          height: LIST_ROW_ARTWORK_SIZE,
          width: LIST_ROW_ARTWORK_SIZE,
        },
        body: {
          ...screenBodyInsets(tokens.spacing),
          paddingBottom: tokens.spacing['2xl'],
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
          color: tokens.text.danger,
        },
        outcomeFailure: {
          color: tokens.text.danger,
          fontSize: 18,
          fontWeight: '700',
        },
        outcomePartial: {
          color: tokens.text.warning,
          fontSize: 18,
          fontWeight: '700',
        },
        outcomeSuccess: {
          color: themeStyles.buttonSuccess.backgroundColor,
          fontSize: 18,
          fontWeight: '700',
        },
        summaryFact: {
          color: themeStyles.textPrimary.color,
        },
        summaryLabel: {
          color: themeStyles.textSecondary.color,
          fontWeight: '700',
        },
        denomination: {
          ...typography.prose,
          color: themeStyles.textSecondary.color,
          flexShrink: 0,
        },
        developerSkip: {
          ...typography.prose,
          color: tokens.text.warning,
        },
        hairline: {
          backgroundColor: themeStyles.border.borderColor,
          height: StyleSheet.hairlineWidth,
          marginVertical: tokens.spacing.md,
        },
        link: {
          color: tokens.text.link,
        },
        measureLabel: {
          fontSize: 14,
          fontWeight: '700',
          left: 0,
          opacity: 0,
          position: 'absolute',
          top: 0,
        },
        media: {
          alignItems: 'center',
          flexDirection: 'row',
          gap: tokens.spacing.md,
        },
        mediaText: {
          flex: 1,
        },
        methodBlock: {
          gap: settingsCardInnerGap(tokens.spacing),
        },
        methodsLabel: {
          ...typography.prose,
          color: themeStyles.textPrimary.color,
          fontWeight: '700',
        },
        inset: {
          flex: 1,
          paddingBottom: insets.bottom,
        },
        panel: {
          flex: 1,
        },
        scroll: {
          flex: 1,
        },
        stack: {
          gap: settingsCardInnerGap(tokens.spacing),
        },
        status: {
          ...typography.prose,
          color: themeStyles.textSecondary.color,
        },
        tabLabel: {
          color: themeStyles.textPrimary.color,
        },
        subtitle: {
          color: themeStyles.textSecondary.color,
          marginTop: tokens.spacing.xs,
        },
        tab: {
          borderColor: themeStyles.border.borderColor,
          borderRadius: tokens.radii.md,
          borderWidth: 1,
          paddingHorizontal: tokens.spacing.md,
          paddingVertical: tokens.spacing.sm,
        },
        tabSelected: {
          borderColor: tokens.text.warning,
        },
        tabs: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: tokens.spacing.sm,
        },
        title: {
          color: themeStyles.textPrimary.color,
          fontSize: 18,
          fontWeight: '700',
        },
      }),
    [insets.bottom, themeStyles, tokens]
  );

  const tabs = useMemo(() => {
    if (target === null) {
      return [];
    }
    return buildBoostRailTabs(target.channel.channel_values ?? [], target.item?.item_values ?? []);
  }, [target]);

  const activeTab = resolveBoostRailTab(tabs, selectedKey.length > 0 ? selectedKey : null);
  const activeKey = activeTab?.key ?? '';
  const stateOf = (key: BoostPaymentMethodKey): BoostPaymentMethodState => {
    if (key === 'nwc' && isBoostPaymentMethodRailSupported(key, getMobileConfig().boostRails)) {
      return nwcState;
    }
    return BOOST_PAYMENT_STATE_UNAVAILABLE_HERE;
  };
  const row = buildBoostPaymentMethodRow({
    methods: boostPaymentMethodsForRail(activeKey, 'mobile'),
    preferredKey: preferredBoostPaymentMethodKey(prefs, activeKey),
    stateOf,
  });
  const send = useBoostSheetSend(target, {
    methodKey: row.selectedKey,
    rail: activeKey,
  });
  if (send.notice !== null) {
    noticeCopyRef.current = noticeCopy(send.notice, bindTranslate(t));
  }
  const shownNotice = noticeCopyRef.current;
  const parsedAmount = Number(send.amount);
  const totalAmount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
  const recipientTypes = boostRailTabRecipientTypes(activeTab);
  const hasLnaddressRecipient = recipientTypes.some((type) => type === 'lnaddress');
  const hasNodeRecipient = recipientTypes.some((type) => type === 'node');
  const showNameAndMessage =
    activeTab !== null &&
    showBoostNameAndMessageFields({
      hasLnaddressRecipient,
      hasMetaBoost: send.hasMetaBoost,
      hasNodeRecipient,
    });
  const denominationKey = activeTab === null ? null : boostRailDenominationKey(activeTab.key);
  const sendToCreatorLabel = t('value.send_to.creator');
  // TextField draws a 2px border on each side. The hidden label uses the eyebrow type so this
  // width matches that string, and the cap leaves the currency on the same row.
  const amountChrome = tokens.spacing.md * 2 + 4;
  const amountInk = amountLabelInk ?? Math.ceil(sendToCreatorLabel.length * 8);
  const naturalAmountWidth = amountInk + amountChrome + 2;
  const amountRowGap = tokens.spacing.md;
  const denominationReserve = denominationKey !== null ? denominationWidth + amountRowGap : 0;
  const amountCap =
    amountRowWidth === null
      ? naturalAmountWidth
      : Math.max(amountRowWidth - denominationReserve, amountChrome);
  const amountFieldWidth = Math.min(naturalAmountWidth, amountCap);
  const denomination = denominationKey !== null ? t(denominationKey) : null;
  const artworkUri =
    target === null
      ? null
      : primaryListArtworkUrl(target.item?.item_images, target.channel.channel_images);
  const heading =
    target === null
      ? ''
      : target.item !== null
        ? (target.item.title ?? target.channel.title)
        : target.channel.title;
  const subtitle = target?.item !== null && target !== null ? target.channel.title : null;
  const amountForRows =
    send.summaryOpen && send.sentSnapshot !== null ? send.sentSnapshot.amount : send.amount;
  const lightningRows =
    target !== null && activeKey === 'lightning'
      ? manualLightningRowsForTarget(target, amountForRows)
      : null;
  const lightningSources =
    target !== null && activeKey === 'lightning' ? lightningValueRecipientsForTarget(target) : null;
  const recipientRows: BoostRecipientTableRow[] =
    lightningRows !== null
      ? lightningRows.map((recipient, index) => {
          const source = lightningSources?.[index];
          const status = send.statuses[recipient.id];
          const canRetry = send.summaryOpen && status?.phase === 'failed';
          return {
            address: recipient.address,
            amount: recipient.finalAmountSats,
            customKey: recipient.customKey,
            customValue: recipient.customValue,
            fee: source?.fee === true,
            id: recipient.id,
            label: compactBoostRecipientLabel(recipient.name, recipient.address),
            percent: recipient.normalizedSplit,
            retry: canRetry
              ? {
                  disabled: send.submitBusy,
                  label: t('value.boost_messages.retry'),
                  onPress: () => {
                    send.retryFailed(recipient.id);
                  },
                }
              : null,
            split: recipient.split,
            status: status !== undefined ? lightningStatusCopy(status, bindTranslate(t)) : null,
            type: recipient.recipientType ?? source?.type ?? recipient.valueType,
          };
        })
      : shareRows(boostRailTabRecipients(activeTab), totalAmount);
  const liveSummary =
    send.summaryOpen && lightningRows !== null
      ? boostSendSummary(
          lightningRows.map((recipient) => ({
            amountSats: recipient.finalAmountSats,
            id: recipient.id,
            phase: send.statuses[recipient.id]?.phase,
          }))
        )
      : null;
  const shownSummary = liveSummary ?? shownSummaryRef.current;
  const parsedSats = parseBoostSatsAmount(send.amount);
  const walletCanPay =
    row.selected !== null && boostPaymentMethodDisplay(row.selected.state).canPay;
  const selectedMethodKey = row.selectedKey;
  const developerMode = getMobileConfig().localBoostDeveloperMode;
  const developerNotice = developerNoticeText(bindTranslate(t), developerMode);
  const showSkipPayment = developerNotice !== null;
  const walletOptional = developerMode === 'skip-wallet';
  const railSupported = isBoostRailSupported(activeKey, getMobileConfig().boostRails);
  const previewLocked = boostFormPreviewLocked({
    walletOptional,
    railSupported,
    canPay: walletCanPay,
  });
  const submitStaysEnabled = isTierKnown && !evaluateFeature('boost').allowed;
  const submitDisabled = previewLocked
    ? true
    : submitStaysEnabled
      ? false
      : selectedMethodKey !== null &&
        (send.submitBusy || parsedSats === null || (!walletOptional && !walletCanPay));
  const methodTone: BoostPaymentMethodTone | null = row.selected?.display.tone ?? null;
  const methodKey = row.selected?.key ?? null;
  const balanceText =
    methodKey === 'nwc'
      ? nwcConnectedBalanceText(nwcState, t('value.nwc.balance_unavailable'), (count) =>
          t('value.nwc.balance_sats', { count })
        )
      : null;
  useNwcBalanceWhileShown(target !== null && balanceText !== null);
  const setupAction = row.selected?.display.action ?? null;
  const railLabelKey = boostRailLabelKey(activeKey);
  const railLabel = railLabelKey !== null ? t(railLabelKey) : '';
  const showSetup = railSupported && (setupAction === 'set_up' || setupAction === 'reconnect');
  const showKeysendWarning =
    row.selected !== null &&
    lightningKeysendWarningApplies({
      recipientTypes,
      state: row.selected.state,
    });

  const onMethodChange = (methodKeyNext: BoostPaymentMethodKey): void => {
    if (preferenceWriteRef.current || activeKey === '') {
      return;
    }
    setPreferenceError(false);
    preferenceWriteRef.current = true;
    void writePreferredBoostPaymentMethod(activeKey, methodKeyNext).then(
      (result) => {
        preferenceWriteRef.current = false;
        if (!result.saved) {
          setPreferenceError(true);
        }
      },
      () => {
        preferenceWriteRef.current = false;
        setPreferenceError(true);
      }
    );
  };

  const onLeaveForSetup = (): void => {
    send.holdBoostSetupDraft({
      amount: send.amount,
      channelId,
      itemId,
      message: send.message,
      senderName: send.senderName,
    });
    leaveForSetup();
    navigateToValueForValueSetup();
  };

  const outcomeHeading =
    shownSummary === null
      ? ''
      : shownSummary.outcome === 'success'
        ? t('value.boost_messages.outcome_success')
        : shownSummary.outcome === 'partial'
          ? t('value.boost_messages.outcome_partial')
          : t('value.boost_messages.outcome_failure');
  const outcomeSentence =
    shownSummary === null
      ? ''
      : t('value.boost_messages.outcome_counts', {
          sats: shownSummary.sentSats,
          succeeded: shownSummary.succeeded,
          total: shownSummary.total,
        });
  const outcomeStyle =
    shownSummary?.outcome === 'success'
      ? styles.outcomeSuccess
      : shownSummary?.outcome === 'partial'
        ? styles.outcomePartial
        : styles.outcomeFailure;
  const summaryName =
    send.sentSnapshot !== null && send.sentSnapshot.senderName.trim() !== ''
      ? send.sentSnapshot.senderName
      : t('misc.anonymous');
  const summaryMessage =
    send.sentSnapshot !== null && send.sentSnapshot.message.trim() !== ''
      ? send.sentSnapshot.message
      : t('misc.optional');
  const selectedMethodLabel = row.selected !== null ? t(row.selected.labelKey) : '';

  useEffect(() => {
    if (!send.summaryOpen) {
      shownSummaryRef.current = null;
      return;
    }
    if (liveSummary !== null) {
      shownSummaryRef.current = liveSummary;
    }
  }, [liveSummary, send.summaryOpen]);

  useEffect(() => {
    if (!send.summaryOpen) {
      celebratedSuccessRef.current = false;
      setFireworksVisible(false);
      return;
    }
    if (shownSummary?.outcome !== 'success' || celebratedSuccessRef.current) {
      return;
    }
    celebratedSuccessRef.current = true;
    AccessibilityInfo.announceForAccessibility(`${outcomeHeading}. ${outcomeSentence}`);
    playBoostSuccessHaptic(reduceMotion);
    if (!reduceMotion) {
      setFireworksVisible(true);
    }
  }, [outcomeHeading, outcomeSentence, reduceMotion, send.summaryOpen, shownSummary?.outcome]);

  useEffect(() => {
    if (!send.summaryOpen || shownSummary === null || shownSummary.outcome === 'success') {
      return;
    }
    AccessibilityInfo.announceForAccessibility(`${outcomeHeading}. ${outcomeSentence}`);
  }, [
    outcomeHeading,
    outcomeSentence,
    send.summaryOpen,
    shownSummary?.outcome,
    shownSummary?.sentSats,
    shownSummary?.succeeded,
  ]);

  const actions: FormAction[] =
    send.summaryOpen && shownSummary !== null
      ? shownSummary.outcome === 'success'
        ? [
            {
              label: t('misc.done'),
              onPress: onClose,
              testID: 'boost-sheet-done',
            },
          ]
        : [
            {
              disabled: send.submitBusy,
              label: t('value.boost_messages.retry_all_failed'),
              loading: send.submitBusy,
              onPress: () => {
                send.retryFailed();
              },
              testID: 'boost-sheet-retry-all',
            },
          ]
      : [
          {
            disabled: previewLocked,
            label: t('misc.cancel'),
            onPress: onClose,
            testID: 'boost-sheet-cancel',
            variant: 'secondary',
          },
          {
            disabled: submitDisabled,
            label: t('misc.submit'),
            loading: send.submitBusy,
            onPress: () => {
              send.submit({
                rail: activeKey,
                railCanPay: selectedMethodKey !== null,
                walletCanPay,
              });
            },
            testID: 'boost-sheet-submit',
          },
        ];
  const senderBlockText =
    send.senderBlockMessage !== null && send.senderBlockMessage.trim() !== ''
      ? send.senderBlockMessage
      : t('value.boost_messages.sender_blocked_preflight_fallback');
  const termsLabel = t('value.meta_boost.title');
  const statusTestId = methodKey === null ? undefined : `boost-sheet-status-${methodKey}`;

  return (
    <>
      <AppOverlay animation="slide" onRequestClose={onClose} visible={target !== null}>
        <OverlayPanel style={styles.panel} testID="boost-sheet">
          <SlideUpDismissGesture enabled holdOffsetOnDismiss onDismiss={onClose}>
            <View style={styles.inset}>
              <HeaderBarChrome
                backAccessibilityLabel={t('misc.dismiss')}
                backIcon="chevron-down"
                backTestID="boost-sheet-close"
                onBack={onClose}
                title={t('value.boost')}
              />
              <KeyboardAwareView style={styles.scroll}>
                <SlideUpDismissFrame>
                  {(dismissScroll) => (
                    <GestureDetector gesture={dismissScroll.gesture}>
                      <KeyboardAwareScrollView
                        collapsable={false}
                        contentContainerStyle={styles.body}
                        keyboardDismissMode="on-drag"
                        keyboardShouldPersistTaps="handled"
                        onScroll={dismissScroll.onScroll}
                        scrollEventThrottle={16}
                        style={styles.scroll}
                      >
                        <Pressable
                          accessible={false}
                          onPress={Keyboard.dismiss}
                          style={styles.scroll}
                        >
                          <View style={styles.stack}>
                            <View style={styles.media}>
                              <CoverImage
                                decodeEdge={LIST_ROW_ARTWORK_SIZE}
                                opensViewer={false}
                                style={styles.artwork}
                                uri={artworkUri}
                              />
                              <View style={styles.mediaText}>
                                <Text style={styles.title}>{heading}</Text>
                                {subtitle !== null && subtitle.length > 0 ? (
                                  <Text style={styles.subtitle}>{subtitle}</Text>
                                ) : null}
                              </View>
                            </View>
                            {send.summaryOpen && shownSummary !== null ? (
                              <View style={styles.methodBlock} testID="boost-sheet-summary">
                                <Text
                                  accessibilityLiveRegion="polite"
                                  accessibilityRole="header"
                                  style={outcomeStyle}
                                  testID="boost-sheet-summary-heading"
                                >
                                  {outcomeHeading}
                                </Text>
                                <Text
                                  style={styles.summaryFact}
                                  testID="boost-sheet-summary-counts"
                                >
                                  {outcomeSentence}
                                </Text>
                                {selectedMethodLabel !== '' ? (
                                  <>
                                    <Text style={styles.summaryLabel}>
                                      {t('value.payment_methods.methods_label')}
                                    </Text>
                                    <Text
                                      style={styles.summaryFact}
                                      testID="boost-sheet-summary-method"
                                    >
                                      {selectedMethodLabel}
                                    </Text>
                                  </>
                                ) : null}
                                <Text style={styles.summaryLabel}>
                                  {t('value.send_to.creator')}
                                </Text>
                                <Text
                                  style={styles.summaryFact}
                                  testID="boost-sheet-summary-amount"
                                >
                                  {send.sentSnapshot?.amount ?? send.amount}
                                  {denomination !== null ? ` ${denomination}` : ''}
                                </Text>
                                <Text style={styles.summaryLabel}>{t('value.your_name')}</Text>
                                <Text style={styles.summaryFact} testID="boost-sheet-summary-name">
                                  {summaryName}
                                </Text>
                                <Text style={styles.summaryLabel}>{t('value.message')}</Text>
                                <Text
                                  style={styles.summaryFact}
                                  testID="boost-sheet-summary-message"
                                >
                                  {summaryMessage}
                                </Text>
                                {showSkipPayment ? (
                                  <Text
                                    accessibilityLiveRegion="polite"
                                    style={styles.developerSkip}
                                    testID="boost-sheet-skip-payment"
                                  >
                                    {developerNotice}
                                  </Text>
                                ) : null}
                              </View>
                            ) : (
                              <>
                                {tabs.length > 1 ? (
                                  <View style={styles.tabs}>
                                    {tabs.map((tab) => {
                                      const labelKey = boostRailLabelKey(tab.key);
                                      const label = labelKey !== null ? t(labelKey) : tab.key;
                                      const selected = tab.key === activeKey;
                                      return (
                                        <Pressable
                                          accessibilityRole="button"
                                          accessibilityState={{ selected }}
                                          key={tab.key}
                                          onPress={() => {
                                            setSelectedKey(tab.key);
                                          }}
                                          style={[styles.tab, selected ? styles.tabSelected : null]}
                                          testID={`boost-sheet-value-${tab.key}`}
                                        >
                                          <Text style={styles.tabLabel}>{label}</Text>
                                        </Pressable>
                                      );
                                    })}
                                  </View>
                                ) : null}
                                {activeKey !== '' || showSkipPayment ? (
                                  <View style={styles.methodBlock}>
                                    {selectedMethodKey !== null ? (
                                      <>
                                        <Text
                                          accessibilityRole="header"
                                          style={styles.methodsLabel}
                                        >
                                          {t('value.payment_methods.methods_label')}
                                        </Text>
                                        <OptionChipGroup
                                          onChange={onMethodChange}
                                          options={row.chips.map((chip) => ({
                                            label: t(chip.labelKey),
                                            testID: `boost-sheet-method-${chip.key}`,
                                            value: chip.key,
                                          }))}
                                          testID="boost-sheet-methods"
                                          value={selectedMethodKey}
                                        />
                                        {preferenceError ? (
                                          <Text
                                            accessibilityLiveRegion="polite"
                                            style={styles.danger}
                                            testID="boost-sheet-default-error"
                                          >
                                            {t('value.payment_methods.default_error')}
                                          </Text>
                                        ) : null}
                                        {methodTone === 'pending' ? (
                                          <View accessibilityState={{ busy: true }}>
                                            <Text
                                              accessibilityLiveRegion="polite"
                                              style={styles.status}
                                              testID={statusTestId}
                                            >
                                              {t('value.payment_methods.status.checking')}
                                            </Text>
                                          </View>
                                        ) : null}
                                        {methodTone === 'connected' ? (
                                          <View style={styles.connectedRow}>
                                            <View accessible={false} style={styles.connectedDot} />
                                            <Text
                                              accessibilityLiveRegion="polite"
                                              style={styles.connected}
                                              testID={statusTestId}
                                            >
                                              {t('value.payment_methods.status.connected')}
                                            </Text>
                                          </View>
                                        ) : null}
                                        {balanceText !== null ? (
                                          <Text style={styles.status} testID="boost-sheet-balance">
                                            {balanceText}
                                          </Text>
                                        ) : null}
                                        {methodTone === 'reconnect' ? (
                                          <Text
                                            accessibilityLiveRegion="polite"
                                            style={styles.status}
                                            testID={statusTestId}
                                          >
                                            {t('value.payment_methods.status.reconnect')}
                                          </Text>
                                        ) : null}
                                        {methodTone === 'not_connected' ? (
                                          <Text
                                            accessibilityLiveRegion="polite"
                                            style={styles.status}
                                            testID={statusTestId}
                                          >
                                            {t('value.payment_methods.status.not_connected')}
                                          </Text>
                                        ) : null}
                                      </>
                                    ) : activeKey !== '' ? (
                                      <>
                                        <Text
                                          accessibilityRole="header"
                                          style={styles.methodsLabel}
                                        >
                                          {t('value.payment_methods.methods_label')}
                                        </Text>
                                        <Text style={styles.status} testID="boost-sheet-rail-label">
                                          {railLabel}
                                        </Text>
                                      </>
                                    ) : null}
                                    {showSkipPayment ? (
                                      <Text
                                        accessibilityLiveRegion="polite"
                                        style={styles.developerSkip}
                                        testID="boost-sheet-skip-payment"
                                      >
                                        {developerNotice}
                                      </Text>
                                    ) : null}
                                    {!railSupported && railLabel !== '' ? (
                                      <Text
                                        accessibilityLiveRegion="polite"
                                        style={styles.status}
                                        testID="boost-sheet-not-supported"
                                      >
                                        {t('value.payment_methods.not_supported', {
                                          rail: railLabel,
                                        })}
                                      </Text>
                                    ) : null}
                                    {railSupported &&
                                    selectedMethodKey === null &&
                                    activeKey !== '' ? (
                                      <Text
                                        accessibilityLiveRegion="polite"
                                        style={styles.status}
                                        testID="boost-sheet-rail-unavailable"
                                      >
                                        {t('value.payment_methods.rail_not_available')}
                                      </Text>
                                    ) : null}
                                    {showSetup && methodKey !== null ? (
                                      <Text
                                        style={styles.status}
                                        testID="boost-sheet-setup-explanation"
                                      >
                                        {t(`value.payment_methods.${methodKey}.description`)}
                                      </Text>
                                    ) : null}
                                    {showSetup ? (
                                      <Button
                                        fullWidth
                                        label={
                                          setupAction === 'reconnect'
                                            ? t('value.payment_methods.action.reconnect')
                                            : t('value.payment_methods.action.set_up')
                                        }
                                        onPress={onLeaveForSetup}
                                        size="form"
                                        testID={
                                          setupAction === 'reconnect'
                                            ? 'boost-sheet-reconnect'
                                            : 'boost-sheet-set-up'
                                        }
                                        variant="secondary"
                                      />
                                    ) : null}
                                    <View
                                      style={styles.hairline}
                                      testID="boost-sheet-setup-hairline"
                                    />
                                  </View>
                                ) : null}
                                <View
                                  onLayout={(event) => {
                                    const next = Math.ceil(event.nativeEvent.layout.width);
                                    setAmountRowWidth((current) =>
                                      current === next ? current : next
                                    );
                                  }}
                                  style={styles.amountRow}
                                >
                                  <Text
                                    accessibilityElementsHidden
                                    importantForAccessibility="no"
                                    onTextLayout={(event) => {
                                      const ink = event.nativeEvent.lines.reduce(
                                        (sum, line) => sum + line.width,
                                        0
                                      );
                                      const next = Math.ceil(ink);
                                      setAmountLabelInk((current) =>
                                        current === next ? current : next
                                      );
                                    }}
                                    style={styles.measureLabel}
                                  >
                                    {sendToCreatorLabel}
                                  </Text>
                                  <TextField
                                    accessibilityLabel={sendToCreatorLabel}
                                    editable={!send.submitBusy && !previewLocked}
                                    eyebrow={sendToCreatorLabel}
                                    invalid={send.amountInvalid}
                                    keyboardType="decimal-pad"
                                    onChangeText={send.setAmount}
                                    placeholder={DEFAULT_AMOUNT}
                                    style={[styles.amountField, { width: amountFieldWidth }]}
                                    testID="boost-sheet-amount"
                                    value={send.amount}
                                  />
                                  {denomination !== null ? (
                                    <Text
                                      onLayout={(event) => {
                                        const next = Math.ceil(event.nativeEvent.layout.width);
                                        setDenominationWidth((current) =>
                                          current === next ? current : next
                                        );
                                      }}
                                      style={styles.denomination}
                                    >
                                      {denomination}
                                    </Text>
                                  ) : null}
                                </View>
                                {send.amountInvalid ? (
                                  <Text
                                    accessibilityLiveRegion="polite"
                                    style={styles.danger}
                                    testID="boost-sheet-amount-error"
                                  >
                                    {t('value.boost_messages.amount_input_invalid_number')}
                                  </Text>
                                ) : null}
                                {showNameAndMessage ? (
                                  <>
                                    <TextField
                                      accessibilityLabel={t('value.your_name')}
                                      editable={send.messageEditable && !previewLocked}
                                      eyebrow={t('value.your_name')}
                                      onChangeText={send.setSenderName}
                                      placeholder={t('misc.anonymous')}
                                      testID="boost-sheet-name"
                                      value={send.senderName}
                                    />
                                    <TextField
                                      accessibilityLabel={t('value.message')}
                                      editable={send.messageEditable && !previewLocked}
                                      eyebrow={t('value.message')}
                                      maxLength={
                                        typeof send.messageMaxLength === 'number'
                                          ? send.messageMaxLength
                                          : undefined
                                      }
                                      multiline
                                      onChangeText={send.setMessage}
                                      placeholder={t('misc.optional')}
                                      testID="boost-sheet-message"
                                      value={send.message}
                                    />
                                    {send.capabilityStatus === 'loading' ? (
                                      <Text
                                        accessibilityLiveRegion="polite"
                                        style={styles.status}
                                        testID="boost-sheet-capability-loading"
                                      >
                                        {t(
                                          'value.boost_messages.mbrssV1_capability_loading_status'
                                        )}
                                      </Text>
                                    ) : null}
                                    {send.capabilityStatus === 'unavailable' ? (
                                      <Text
                                        accessibilityLiveRegion="polite"
                                        style={styles.status}
                                        testID="boost-sheet-capability-unavailable"
                                      >
                                        {t('value.boost_messages.mbrssV1_capability_unavailable')}
                                      </Text>
                                    ) : null}
                                    {send.capabilityStatus === 'sender_blocked' ? (
                                      <Text
                                        accessibilityLiveRegion="polite"
                                        style={styles.status}
                                        testID="boost-sheet-sender-blocked"
                                      >
                                        {senderBlockText}
                                      </Text>
                                    ) : null}
                                    {send.termsUrl !== null ? (
                                      <Pressable
                                        accessibilityLabel={termsLabel}
                                        accessibilityRole="link"
                                        onPress={() => {
                                          const termsUrl = send.termsUrl;
                                          if (termsUrl === null) {
                                            return;
                                          }
                                          void Linking.openURL(termsUrl).catch(() => {
                                            // The sheet stays open when the OS refuses the link.
                                          });
                                        }}
                                        testID="boost-sheet-terms"
                                      >
                                        <Text style={styles.link}>{termsLabel}</Text>
                                      </Pressable>
                                    ) : null}
                                    {(send.capabilityStatus === 'ready' ||
                                      send.capabilityStatus === 'sender_blocked') &&
                                    send.termsUrl === null ? (
                                      <Text
                                        style={styles.status}
                                        testID="boost-sheet-terms-missing"
                                      >
                                        {t('value.meta_boost.no_terms')}
                                      </Text>
                                    ) : null}
                                  </>
                                ) : target !== null ? (
                                  <Text style={styles.status} testID="boost-sheet-message-notice">
                                    {t('value.boost_messages.not_enabled')}
                                  </Text>
                                ) : null}
                                {send.agreementPhase === 'loading' ? (
                                  <LoadingSection testID="boost-sheet-agreement-loading" />
                                ) : null}
                                {send.agreementPhase === 'error' ? (
                                  <RetryableError
                                    errorKey="errors.generic"
                                    onRetry={send.retryAgreement}
                                    testID="boost-sheet-agreement-error"
                                  />
                                ) : null}
                                {send.agreementPhase === 'prompt' ||
                                send.agreementPhase === 'declined' ? (
                                  <View style={styles.methodBlock} testID="boost-sheet-agreement">
                                    <Text
                                      accessibilityLiveRegion="polite"
                                      style={styles.status}
                                      testID="boost-sheet-agreement-status"
                                    >
                                      {t('boosts_agreement.stopped')}
                                    </Text>
                                    <Button
                                      fullWidth
                                      label={t('boosts_agreement.open')}
                                      onPress={() => {
                                        send.holdBoostSetupDraft({
                                          amount: send.amount,
                                          channelId,
                                          itemId,
                                          message: send.message,
                                          senderName: send.senderName,
                                        });
                                        leaveForSetup();
                                        navigateToBoostsAgreement();
                                      }}
                                      size="form"
                                      testID="boost-sheet-agreement-open"
                                      variant="secondary"
                                    />
                                  </View>
                                ) : null}
                                {showKeysendWarning ? (
                                  <Text
                                    accessibilityLiveRegion="polite"
                                    style={styles.status}
                                    testID="boost-sheet-keysend-warning"
                                  >
                                    {t('value.payment_methods.keysend_warning')}
                                  </Text>
                                ) : null}
                              </>
                            )}
                            <BoostRecipientTable denomination={denomination} rows={recipientRows} />
                            {fireworksVisible ? (
                              <BoostFireworks
                                onFinished={() => {
                                  setFireworksVisible(false);
                                }}
                              />
                            ) : null}
                          </View>
                          <FormActions actions={actions} layout="row" style={styles.actions} />
                        </Pressable>
                      </KeyboardAwareScrollView>
                    </GestureDetector>
                  )}
                </SlideUpDismissFrame>
              </KeyboardAwareView>
            </View>
          </SlideUpDismissGesture>
        </OverlayPanel>
      </AppOverlay>
      <ConfirmDialog
        body={
          send.largeBoostPrompt === null
            ? ''
            : t('value.large_boost.body', {
                amount: send.largeBoostPrompt.amount,
                denomination: bindTranslate(t)(send.largeBoostPrompt.denominationKey),
                recipient:
                  send.largeBoostPrompt.recipientName !== ''
                    ? send.largeBoostPrompt.recipientName
                    : t('value.large_boost.recipient_fallback'),
              })
        }
        cancelLabel={t('misc.cancel')}
        cancelTestID="boost-large-confirm-cancel"
        confirmLabel={t('value.large_boost.confirm')}
        confirmTestID="boost-large-confirm-send"
        onCancel={send.dismissLargeBoost}
        onConfirm={send.confirmLargeBoost}
        testID="boost-large-confirm"
        title={t('value.large_boost.title')}
        visible={send.largeBoostPrompt !== null}
      />
      <ConfirmDialog
        body={t('value.payment_methods.rail_not_available')}
        cancelLabel={t('misc.close')}
        cancelTestID="boost-not-available-close"
        onCancel={send.dismissNotAvailable}
        testID="boost-not-available"
        title={t('value.boost')}
        visible={send.notAvailableVisible}
      />
      <ConfirmDialog
        body={t('authentication.login_required')}
        cancelLabel={t('misc.close')}
        cancelTestID="boost-login-required-close"
        confirmLabel={t('authentication.login')}
        confirmTestID="boost-login-required-login"
        onCancel={send.dismissLoginRequired}
        onConfirm={() => {
          send.dismissLoginRequired();
          onRequestLogin();
        }}
        testID="boost-login-required"
        title={t('instructions.login_required')}
        visible={send.loginRequiredVisible}
      />
      <ConfirmDialog
        body={shownNotice?.body ?? ''}
        cancelLabel={shownNotice?.button ?? t('misc.ok')}
        cancelTestID="boost-sheet-notice-close"
        onCancel={send.dismissNotice}
        testID="boost-sheet-notice"
        title={shownNotice?.title ?? t('value.boost')}
        visible={send.notice !== null}
      />
    </>
  );
}
