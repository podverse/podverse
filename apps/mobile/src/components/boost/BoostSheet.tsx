import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { DTOChannel, DTOItem } from '@podverse/helpers';
import { primaryListArtworkUrl } from '@podverse/helpers';
import { showBoostNameAndMessageFields } from '@podverse/v4v-helpers';

import { bindTranslate } from '../../i18n/bindTranslate';
import type { MobileBoostFailureCopy } from '../../lib/boost/mobileBoostFailureCopy';
import { parseBoostSatsAmount } from '../../lib/boost/mobileBoostRecipients';
import { SlideUpDismissFrame } from '../../navigation/SlideUpDismissContent';
import { SlideUpDismissGesture } from '../../navigation/SlideUpDismissGesture';
import {
  formActionsTopGap,
  LIST_ROW_ARTWORK_SIZE,
  screenBodyInsets,
  settingsCardInnerGap,
} from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { ConfirmDialog } from '../feedback/ConfirmDialog';
import type { FormAction } from '../form/FormActions';
import { FormActions } from '../form/FormActions';
import { TextField } from '../form/TextField';
import { AppOverlay, OverlayPanel } from '../overlay';
import { Button, CoverImage } from '../primitives';
import { HeaderBarChrome } from '../screen/HeaderBarChrome';
import {
  boostRecipientsForTab,
  boostValueDenominationKey,
  boostValueLabelKey,
  buildBoostValueTabs,
  recipientTypesForTab,
} from './boostFormModel';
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
  onClose: () => void;
  target: BoostSheetTarget | null;
};

type NoticeCopy = {
  body: string;
  button: string;
  title: string;
};

type SheetTranslate = (key: string, values?: Record<string, string | number>) => string;

const DEFAULT_AMOUNT = '1';

const failureExtra = (failure: MobileBoostFailureCopy, t: SheetTranslate): string | null => {
  switch (failure.kind) {
    case 'failed':
      return null;
    case 'invoice_timeout':
      return t('value.boost_messages.invoice_timeout');
    case 'not_configured':
      return t('v4v.alby.not_configured');
    case 'provider_message':
      return failure.message;
    case 'session_ended':
      return t('v4v.alby.session_ended_body');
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
    case 'session_ended':
      return {
        title: t('v4v.alby.session_ended_title'),
        body: t('v4v.alby.session_ended_body'),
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

/**
 * Creator boost form on a full-screen overlay. Lightning submit pays through the connected value
 * provider. Other value tabs tell the listener that sending is not available yet.
 */
export function BoostSheet({ onClose, target }: BoostSheetProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const [selectedKey, setSelectedKey] = useState('');
  const [amountLabelInk, setAmountLabelInk] = useState<number | null>(null);
  const [amountRowWidth, setAmountRowWidth] = useState<number | null>(null);
  const [denominationWidth, setDenominationWidth] = useState(0);
  const send = useBoostSheetSend(target);
  const noticeCopyRef = useRef<NoticeCopy | null>(null);

  const channelId = target?.channel.id_text ?? '';
  const itemId = target?.item?.id_text ?? '';

  useEffect(() => {
    setSelectedKey('');
  }, [channelId, itemId]);

  if (send.notice !== null) {
    noticeCopyRef.current = noticeCopy(send.notice, bindTranslate(t));
  }
  const shownNotice = noticeCopyRef.current;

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
        danger: {
          color: tokens.text.danger,
        },
        denomination: {
          color: themeStyles.textSecondary.color,
          flexShrink: 0,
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
    return buildBoostValueTabs(target.channel, target.item);
  }, [target]);

  const activeKey = selectedKey.length > 0 ? selectedKey : (tabs[0]?.key ?? '');
  const activeTab = tabs.find((tab) => tab.key === activeKey) ?? tabs[0] ?? null;
  const parsedAmount = Number(send.amount);
  const totalAmount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
  const lightningTab = activeKey === 'lightning';
  const lightningRecipients =
    target !== null && lightningTab ? lightningValueRecipientsForTarget(target) : [];
  const otherRecipientTypes = lightningTab ? [] : recipientTypesForTab(activeTab);
  const hasLnaddressRecipient = lightningTab
    ? lightningRecipients.some((recipient) => recipient.type === 'lnaddress')
    : otherRecipientTypes.some((type) => type === 'lnaddress');
  const hasNodeRecipient = lightningTab
    ? lightningRecipients.some((recipient) => recipient.type === 'node')
    : otherRecipientTypes.some((type) => type === 'node');
  const showNameAndMessage =
    activeTab !== null &&
    showBoostNameAndMessageFields({
      hasLnaddressRecipient,
      hasMetaBoost: send.hasMetaBoost,
      hasNodeRecipient,
    });
  const denominationKey = activeTab === null ? null : boostValueDenominationKey(activeTab.key);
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
  const lightningRows =
    target !== null && lightningTab ? manualLightningRowsForTarget(target, send.amount) : null;
  const otherRecipients =
    lightningRows === null ? boostRecipientsForTab(activeTab, totalAmount) : [];
  const recipientRows =
    lightningRows !== null
      ? lightningRows.map((recipient) => {
          const trimmedName = recipient.name?.trim() ?? '';
          const label = trimmedName !== '' ? trimmedName : recipient.address;
          const status = send.statuses[recipient.id];
          return {
            amount: recipient.finalAmountSats,
            id: recipient.id,
            label,
            percent: recipient.normalizedSplit,
            status: status !== undefined ? lightningStatusCopy(status, bindTranslate(t)) : null,
          };
        })
      : otherRecipients.map((recipient) => ({
          amount: recipient.amount,
          id: recipient.id,
          label:
            recipient.name !== null && recipient.name.length > 0
              ? recipient.name
              : recipient.address,
          percent: recipient.splitPercent,
          status: null,
        }));
  const parsedSats = parseBoostSatsAmount(send.amount);
  const submitDisabled =
    lightningTab &&
    (send.submitBusy ||
      parsedSats === null ||
      (!send.skipsLightningPayment && send.albyPhase !== 'connected'));
  const actions: FormAction[] = [
    {
      label: t('misc.cancel'),
      onPress: onClose,
      testID: 'boost-sheet-cancel',
      variant: 'secondary',
    },
    send.showBack
      ? {
          label: t('misc.go_back'),
          onPress: send.goBack,
          testID: 'boost-sheet-back',
        }
      : {
          disabled: submitDisabled,
          label: t('misc.submit'),
          loading: lightningTab && send.submitBusy,
          onPress: () => {
            send.submit(activeKey);
          },
          testID: 'boost-sheet-submit',
        },
  ];
  const senderBlockText =
    send.senderBlockMessage !== null && send.senderBlockMessage.trim() !== ''
      ? send.senderBlockMessage
      : t('value.boost_messages.sender_blocked_preflight_fallback');
  const termsLabel = t('value.meta_boost.title');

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
              <SlideUpDismissFrame>
                {(dismissScroll) => (
                  <GestureDetector gesture={dismissScroll.gesture}>
                    <ScrollView
                      contentContainerStyle={styles.body}
                      keyboardShouldPersistTaps="handled"
                      onScroll={dismissScroll.onScroll}
                      scrollEventThrottle={16}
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
                        {tabs.length > 1 ? (
                          <View style={styles.tabs}>
                            {tabs.map((tab) => {
                              const labelKey = boostValueLabelKey(tab.key);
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
                        <View
                          onLayout={(event) => {
                            const next = Math.ceil(event.nativeEvent.layout.width);
                            setAmountRowWidth((current) => (current === next ? current : next));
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
                              setAmountLabelInk((current) => (current === next ? current : next));
                            }}
                            style={styles.measureLabel}
                          >
                            {sendToCreatorLabel}
                          </Text>
                          <TextField
                            accessibilityLabel={sendToCreatorLabel}
                            editable={!send.submitBusy}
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
                              editable={send.messageEditable}
                              eyebrow={t('value.your_name')}
                              onChangeText={send.setSenderName}
                              placeholder={t('misc.anonymous')}
                              testID="boost-sheet-name"
                              value={send.senderName}
                            />
                            <TextField
                              accessibilityLabel={t('value.message')}
                              editable={send.messageEditable}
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
                                {t('value.boost_messages.mbrssV1_capability_loading_status')}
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
                              <Text style={styles.status} testID="boost-sheet-terms-missing">
                                {t('value.meta_boost.no_terms')}
                              </Text>
                            ) : null}
                          </>
                        ) : target !== null ? (
                          <Text style={styles.status} testID="boost-sheet-message-notice">
                            {t('value.boost_messages.not_enabled')}
                          </Text>
                        ) : null}
                        {send.albyPhase === 'disconnected' ? (
                          <Button
                            fullWidth
                            label={t('v4v.alby.connect')}
                            loading={send.connectBusy}
                            onPress={send.connect}
                            size="form"
                            testID="boost-sheet-connect"
                          />
                        ) : null}
                        {send.connectFailed ? (
                          <Text
                            accessibilityLiveRegion="polite"
                            style={styles.danger}
                            testID="boost-sheet-alby-error"
                          >
                            {t('v4v.alby.connect_failed')}
                          </Text>
                        ) : null}
                        <BoostRecipientTable denomination={denomination} rows={recipientRows} />
                      </View>
                      <FormActions actions={actions} layout="row" style={styles.actions} />
                    </ScrollView>
                  </GestureDetector>
                )}
              </SlideUpDismissFrame>
            </View>
          </SlideUpDismissGesture>
        </OverlayPanel>
      </AppOverlay>
      <ConfirmDialog
        body={t('features.search.not_available_yet')}
        cancelLabel={t('misc.close')}
        cancelTestID="boost-not-available-close"
        onCancel={send.dismissNotAvailable}
        testID="boost-not-available"
        title={t('value.boost')}
        visible={send.notAvailableVisible}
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
