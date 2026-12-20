'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  type DTOChannel,
  type DTOChannelValueRecipient,
  type DTOItem,
  type DTOItemValueRecipient,
  isValueForValueAgreementAllowed,
} from '@podverse/helpers';
import { Button, ChipRow, FormStack, ModalActions } from '@podverse/ui';
import { isLnaddressRecipient } from '@podverse/v4v-btc-ln/web';
import type { BoostSendSummary as BoostSendSummaryModel } from '@podverse/v4v-helpers';
import {
  BOOST_PAYMENT_STATE_CHECKING,
  boostFieldsForPayment,
  boostFormPreviewLocked,
  boostRailDenominationKey,
  boostSendSummary,
  isBoostRailSupported,
  lightningKeysendWarningApplies,
  showBoostNameAndMessageFields,
} from '@podverse/v4v-helpers';
import type { MetaBoost } from '@podverse/v4v-metaboost';

import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { useConfig } from '../../contexts/Config';
import { useLocalSettings } from '../../contexts/LocalSettings';
import { useModals } from '../../contexts/Modals';
import { useMembershipGate } from '../../hooks/useMembershipGate';
import { MediaHeaderMini } from '../MediaHeaderMini/MediaHeaderMini';
import { showToast } from '../Toast/Toast';
import { BoostFireworks } from './BoostFireworks';
import {
  boostFormDefaultsLoadKey,
  readBoostFormDefaultsForMethod,
  withBoostFormDefaultsForMethod,
} from './boostFormDefaultsForMethod';
import {
  BOOST_FORM_DRAFT_KEY,
  parseBoostFormDraft,
  serializeBoostFormDraft,
} from './boostFormDraft';
import { BoostFormFields } from './BoostFormFields';
import { BoostHowThisWorks } from './BoostHowThisWorks';
import { BoostMessageNotice } from './BoostMessageNotice';
import { BoostPaymentMethodRow, useBoostPaymentMethodRow } from './BoostPaymentMethodRow';
import type { BoostPaymentScope } from './boostPaymentScope';
import { BoostRecipientInfo } from './BoostRecipientInfo';
import { BoostRecipientStatusList } from './BoostRecipientStatusList';
import { BoostSendSummary } from './BoostSendSummary';
import { useBoostAppRecipients } from './hooks/useBoostAppRecipients';
import { useBoostPayments } from './hooks/useBoostPayments';
import { useBoostRecipients } from './hooks/useBoostRecipients';
import { useBoostRecipientStatuses } from './hooks/useBoostRecipientStatuses';
import {
  BLIP0010_BTC_LN_BOOST_MESSAGE_CHAR_LIMIT,
  useMbrssV1BoostCapability,
} from './hooks/useMbrssV1BoostCapability';

import styles from '../../styles/components/Boost/BoostForm.module.scss';

type ChannelValue = NonNullable<DTOChannel['channel_values']>[number];
type ItemValue = NonNullable<DTOItem['item_values']>[number];

type BoostTab = {
  key: string;
  label: string;
  onClick: () => void;
};

const resolveSourceCurrencyFromValueType = (valueType?: string | null): string | null => {
  if (valueType === 'lightning') {
    return 'BTC';
  }
  return null;
};

type BoostFormBaseProps = {
  channel: DTOChannel | null;
  item: DTOItem | null;
  buttonTabs: BoostTab[];
  selectedKey: string;
  selectedValueKey: string | null;
  selectedChannelValue?: ChannelValue;
  selectedItemValue?: ItemValue;
  metaBoost: MetaBoost | null;
  boostPaymentScope: BoostPaymentScope;
  appRecipientType?: string | null;
  appRecipientRecipientType?: string | null;
  showCreatorInput: boolean;
  showAppInput: boolean;
  showAppRecipientInfo: boolean;
  showMediaHeader: boolean;
  channelRecipients?: DTOChannelValueRecipient[];
  itemRecipients?: DTOItemValueRecipient[];
  recipientTypes?: string[];
  defaultTotalAmountToCreator?: number;
  defaultTotalAmountToApp?: number;
  onDonationSuccess?: () => void;
  successPrimaryButtonLabel?: string;
  successPrimaryButtonOnClick?: () => void;
  noRecipientsFallback?: ReactNode;
};

export const BoostFormBase: React.FC<BoostFormBaseProps> = ({
  channel,
  item,
  buttonTabs,
  selectedKey,
  selectedValueKey,
  selectedChannelValue,
  selectedItemValue,
  metaBoost,
  boostPaymentScope,
  appRecipientType,
  appRecipientRecipientType,
  showCreatorInput,
  showAppInput,
  showAppRecipientInfo,
  showMediaHeader,
  channelRecipients,
  itemRecipients,
  recipientTypes = [],
  defaultTotalAmountToCreator = 1,
  defaultTotalAmountToApp = 0,
  onDonationSuccess,
  successPrimaryButtonLabel,
  successPrimaryButtonOnClick,
  noRecipientsFallback,
}) => {
  const includeCreatorRecipients = boostPaymentScope === 'creator_only';
  const includeAppRecipient = boostPaymentScope === 'app_only';

  const router = useRouter();
  const config = useConfig();
  const { loggedInAccount } = useAccount();
  const { evaluateFeature } = useMembershipGate();
  const { boostFormDefaults, setBoostFormDefaults } = useLocalSettings();
  const { setModalBoost, bumpPublicBoostMessagesRefresh } = useModals();
  const t = useTranslations();
  const tValue = useTranslations('value');
  const tMisc = useTranslations('misc');
  const tDonate = useTranslations('donate');
  const hasSuccessOverride =
    successPrimaryButtonLabel !== undefined && successPrimaryButtonOnClick !== undefined;
  const paymentRail = boostPaymentScope === 'app_only' ? 'lightning' : (selectedValueKey ?? '');
  const paymentMethods = useBoostPaymentMethodRow(paymentRail);
  const selectedMethodKey = paymentMethods.selected?.key ?? null;
  const defaultsLoadKey = boostFormDefaultsLoadKey(selectedValueKey, selectedMethodKey);
  const [totalAmountToCreator, setTotalAmountToCreator] = useState<number>(() => {
    if (boostPaymentScope === 'app_only') {
      return 0;
    }
    return readBoostFormDefaultsForMethod(
      boostFormDefaults,
      selectedValueKey,
      selectedMethodKey,
      defaultTotalAmountToCreator,
      defaultTotalAmountToApp
    ).totalAmountToCreator;
  });
  const [totalAmountToApp, setTotalAmountToApp] = useState<number>(() => {
    if (boostPaymentScope === 'creator_only') {
      return 0;
    }
    return readBoostFormDefaultsForMethod(
      boostFormDefaults,
      selectedValueKey,
      selectedMethodKey,
      defaultTotalAmountToCreator,
      defaultTotalAmountToApp
    ).totalAmountToApp;
  });
  const [yourName, setYourName] = useState<string>(() => {
    return readBoostFormDefaultsForMethod(
      boostFormDefaults,
      selectedValueKey,
      selectedMethodKey,
      defaultTotalAmountToCreator,
      defaultTotalAmountToApp
    ).yourName;
  });
  const [message, setMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHowThisWorks, setShowHowThisWorks] = useState(false);
  const [fireworksVisible, setFireworksVisible] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const shownSummaryRef = useRef<BoostSendSummaryModel | null>(null);
  const celebratedSuccessRef = useRef(false);
  const sentSnapshotRef = useRef<{
    amount: number;
    message: string;
    senderName: string;
  } | null>(null);

  useEffect(() => {
    if (boostPaymentScope === 'app_only') {
      setTotalAmountToCreator(0);
    } else {
      setTotalAmountToApp(0);
    }
  }, [boostPaymentScope]);

  const boostFormDefaultsRef = useRef(boostFormDefaults);
  boostFormDefaultsRef.current = boostFormDefaults;

  const lastSavedRef = useRef<{
    key: string;
    totalAmountToCreator: number;
    totalAmountToApp: number;
    yourName: string;
  } | null>(null);
  /** After a value-tab change, skip one persist pass — save effect still sees pre-load state in its closure. */
  const skipPersistAfterKeyLoadRef = useRef(false);
  /** The defaults effect skips one pass so a restored draft is not replaced by cached amounts. */
  const holdDraftOverDefaultsRef = useRef(false);
  /** Same-tab guard for the pass that follows the hold, including a repeated effect run. */
  const appliedDraftKeyRef = useRef<string | null>(null);

  const channelIdText = channel?.id_text ?? null;
  const openedItemIdText = item?.id_text ?? null;

  useEffect(() => {
    const raw = (() => {
      try {
        return sessionStorage.getItem(BOOST_FORM_DRAFT_KEY);
      } catch {
        return null;
      }
    })();
    if (raw === null) {
      return;
    }
    const draft = parseBoostFormDraft(raw);
    if (draft === null) {
      return;
    }
    const matches =
      boostPaymentScope === 'app_only'
        ? draft.channelIdText === ''
        : channelIdText !== null &&
          draft.channelIdText === channelIdText &&
          draft.itemIdText === openedItemIdText;
    if (!matches) {
      return;
    }
    const creatorAmount = boostPaymentScope === 'app_only' ? 0 : draft.creatorAmount;
    const appAmount = boostPaymentScope === 'creator_only' ? 0 : draft.appAmount;
    setTotalAmountToCreator(creatorAmount);
    setTotalAmountToApp(appAmount);
    setYourName(draft.senderName);
    setMessage(draft.message);
    skipPersistAfterKeyLoadRef.current = true;
    if (selectedValueKey !== null && selectedValueKey !== '') {
      lastSavedRef.current = {
        key: defaultsLoadKey,
        totalAmountToCreator: creatorAmount,
        totalAmountToApp: appAmount,
        yourName: draft.senderName,
      };
    }
    holdDraftOverDefaultsRef.current = true;
    appliedDraftKeyRef.current = defaultsLoadKey;
    try {
      sessionStorage.removeItem(BOOST_FORM_DRAFT_KEY);
    } catch {
      // A later visit can apply the same draft again.
    }
  }, [boostPaymentScope, channelIdText, defaultsLoadKey, openedItemIdText, selectedValueKey]);

  // Load cached defaults only when the value tab or payment method changes — not on every
  // boostFormDefaults save — so local edits stay authoritative and saves are not skipped by a
  // competing reload effect.
  useEffect(() => {
    if (holdDraftOverDefaultsRef.current) {
      holdDraftOverDefaultsRef.current = false;
      return;
    }
    if (appliedDraftKeyRef.current !== null && appliedDraftKeyRef.current === defaultsLoadKey) {
      appliedDraftKeyRef.current = null;
      return;
    }
    if (selectedValueKey === null || selectedValueKey === '') return;
    const entry = readBoostFormDefaultsForMethod(
      boostFormDefaultsRef.current,
      selectedValueKey,
      selectedMethodKey,
      defaultTotalAmountToCreator,
      defaultTotalAmountToApp
    );
    if (boostPaymentScope === 'app_only') {
      setTotalAmountToCreator(0);
      setTotalAmountToApp(entry.totalAmountToApp);
    } else {
      setTotalAmountToCreator(entry.totalAmountToCreator);
      setTotalAmountToApp(0);
    }
    setYourName(entry.yourName);
    lastSavedRef.current = {
      key: defaultsLoadKey,
      totalAmountToCreator: boostPaymentScope === 'app_only' ? 0 : entry.totalAmountToCreator,
      totalAmountToApp: boostPaymentScope === 'creator_only' ? 0 : entry.totalAmountToApp,
      yourName: entry.yourName,
    };
    skipPersistAfterKeyLoadRef.current = true;
  }, [
    boostPaymentScope,
    defaultTotalAmountToApp,
    defaultTotalAmountToCreator,
    defaultsLoadKey,
    selectedMethodKey,
    selectedValueKey,
  ]);

  useEffect(() => {
    if (selectedValueKey === null || selectedValueKey === '') return;
    if (skipPersistAfterKeyLoadRef.current) {
      skipPersistAfterKeyLoadRef.current = false;
      return;
    }
    const sameKey = lastSavedRef.current !== null && lastSavedRef.current.key === defaultsLoadKey;
    const persistedCreator = boostPaymentScope === 'app_only' ? 0 : totalAmountToCreator;
    const persistedApp = boostPaymentScope === 'creator_only' ? 0 : totalAmountToApp;
    const unchanged =
      sameKey &&
      lastSavedRef.current !== null &&
      lastSavedRef.current.totalAmountToCreator === persistedCreator &&
      lastSavedRef.current.totalAmountToApp === persistedApp &&
      lastSavedRef.current.yourName === yourName;
    if (unchanged) return;
    lastSavedRef.current = {
      key: defaultsLoadKey,
      totalAmountToCreator: persistedCreator,
      totalAmountToApp: persistedApp,
      yourName,
    };
    setBoostFormDefaults((prev) =>
      withBoostFormDefaultsForMethod(prev, selectedValueKey, selectedMethodKey, {
        totalAmountToCreator: persistedCreator,
        totalAmountToApp: persistedApp,
        yourName,
      })
    );
  }, [
    defaultsLoadKey,
    selectedMethodKey,
    selectedValueKey,
    boostPaymentScope,
    totalAmountToCreator,
    totalAmountToApp,
    yourName,
    setBoostFormDefaults,
  ]);

  const { appValueRecipient, paymentRecipients: appPaymentRecipients } = useBoostAppRecipients({
    config,
    totalAmountToApp,
    appRecipientType: appRecipientType ?? selectedChannelValue?.type ?? null,
    appRecipientRecipientType,
    includeAppRecipient,
  });

  const {
    channelValueRecipients,
    itemValueRecipients,
    paymentRecipients: creatorPaymentRecipients,
  } = useBoostRecipients({
    selectedChannelValue,
    selectedItemValue,
    channelRecipients,
    itemRecipients,
    totalAmountToCreator,
    includeCreatorRecipients,
  });

  const paymentRecipients = [...creatorPaymentRecipients, ...appPaymentRecipients];

  const {
    hasStatusUpdates,
    recipientStatuses,
    setRecipientStatuses,
    toRecipientStatuses,
    updateRecipientStatus,
  } = useBoostRecipientStatuses();

  const hasLnaddressRecipient = paymentRecipients.some((recipient) =>
    isLnaddressRecipient(recipient.recipient_type ?? '')
  );
  const hasNodeRecipient = paymentRecipients.some(
    (recipient) => recipient.recipient_type === 'node'
  );
  const showNameAndMessage = showBoostNameAndMessageFields({
    hasLnaddressRecipient,
    hasNodeRecipient,
    hasMetaBoost: metaBoost !== null,
  });
  const senderGuid = loggedInAccount?.sender_guid?.trim() ?? '';
  const mbrssV1SenderGuid = senderGuid !== '' ? senderGuid : null;

  const {
    status: mbrssV1CapabilityStatus,
    messageCharLimit: mbrssV1MessageCharLimit,
    termsOfServiceUrl: mbrssV1TermsOfServiceUrl,
    senderBlocked: mbrssV1SenderBlocked,
    senderBlockMessage: mbrssV1SenderBlockMessage,
    preferredCurrency: mbrssV1PreferredCurrency,
    conversionEndpointUrl: mbrssV1ConversionEndpointUrl,
  } = useMbrssV1BoostCapability(metaBoost, {
    fetchEnabled: metaBoost !== null && loggedInAccount !== null && senderGuid !== '',
    senderGuid: mbrssV1SenderGuid,
  });
  const messageMaxLength = useMemo((): number | undefined => {
    if (metaBoost === null) {
      return BLIP0010_BTC_LN_BOOST_MESSAGE_CHAR_LIMIT;
    }
    if (mbrssV1CapabilityStatus === 'success' && mbrssV1MessageCharLimit !== null) {
      return mbrssV1MessageCharLimit;
    }
    return undefined;
  }, [metaBoost, mbrssV1CapabilityStatus, mbrssV1MessageCharLimit]);

  const mbrssV1MessageFieldBlocked =
    metaBoost !== null &&
    (mbrssV1CapabilityStatus !== 'success' ||
      (mbrssV1CapabilityStatus === 'success' && mbrssV1SenderBlocked));
  const mbrssV1MessageLoading = metaBoost !== null && mbrssV1CapabilityStatus === 'loading';
  const mbrssV1CapabilityFailed = metaBoost !== null && mbrssV1CapabilityStatus === 'error';
  const mbrssV1HttpMessagingEnabled =
    metaBoost !== null && mbrssV1CapabilityStatus === 'success' && !mbrssV1SenderBlocked;

  const mbrssV1SenderBlockedPreflightMessage =
    metaBoost !== null &&
    loggedInAccount !== null &&
    mbrssV1CapabilityStatus === 'success' &&
    mbrssV1SenderBlocked
      ? (mbrssV1SenderBlockMessage ?? tValue('boost_messages.sender_blocked_post_fallback'))
      : null;
  const selectedValueType =
    selectedItemValue?.type ?? selectedChannelValue?.type ?? appRecipientType ?? selectedValueKey;
  const sourceAmountCurrencyCode = resolveSourceCurrencyFromValueType(selectedValueType);

  useEffect(() => {
    if (typeof messageMaxLength !== 'number') {
      return;
    }
    setMessage((previous) =>
      previous.length > messageMaxLength ? previous.slice(0, messageMaxLength) : previous
    );
  }, [messageMaxLength]);

  const effectiveTotal = boostPaymentScope === 'app_only' ? totalAmountToApp : totalAmountToCreator;
  const paymentFields = boostFieldsForPayment(loggedInAccount !== null, yourName, message);
  const keysendRecipientTypes =
    boostPaymentScope === 'app_only'
      ? appRecipientRecipientType !== null && appRecipientRecipientType !== undefined
        ? [appRecipientRecipientType]
        : []
      : recipientTypes;
  const agreementVersion = config.public.legal.valueForValueAgreement.version;
  const agreementBlocked =
    boostPaymentScope !== 'app_only' &&
    loggedInAccount !== null &&
    agreementVersion !== '' &&
    !isValueForValueAgreementAllowed(loggedInAccount.account_settings, agreementVersion);
  const signedOutCreatorBoost =
    boostPaymentScope !== 'app_only' && !evaluateFeature('boost').allowed;

  const openValueForValueSetup = (): void => {
    const draftChannelIdText =
      boostPaymentScope === 'app_only' || channelIdText === null ? '' : channelIdText;
    const draft = {
      channelIdText: draftChannelIdText,
      itemIdText: boostPaymentScope === 'app_only' ? null : openedItemIdText,
      creatorAmount: totalAmountToCreator,
      appAmount: totalAmountToApp,
      senderName: yourName,
      message,
    };
    try {
      sessionStorage.setItem(BOOST_FORM_DRAFT_KEY, serializeBoostFormDraft(draft));
    } catch {
      showToast(t('value.payment_methods.draft_error'), 'error');
    }
    if (boostPaymentScope !== 'app_only') {
      setModalBoost({ channel: null, item: null });
    }
    router.push(ROUTES.BOOSTS);
  };

  const { handleSubmitBoost, handleRetryBoost } = useBoostPayments({
    channel,
    item,
    boostPaymentScope,
    config,
    tValue,
    message: paymentFields.message,
    yourName: paymentFields.yourName,
    metaBoost,
    paymentRecipients,
    toRecipientStatuses,
    updateRecipientStatus,
    recipientStatuses,
    setRecipientStatuses,
    setIsSubmitting,
    onBoostSuccess: () => {
      setMessage('');
      bumpPublicBoostMessagesRefresh();
    },
    mbrssV1HttpMessagingEnabled,
    mbrssV1SenderGuid,
    selectedPaymentMethodKey: paymentMethods.selected?.key ?? null,
    onValueForValueAgreementRequired: () => {
      router.push(ROUTES.BOOSTS_AGREEMENT);
    },
  });

  const totalAmountZeroOrLess = effectiveTotal <= 0;
  const selectedCanPay = paymentMethods.selected?.display.canPay === true;
  const walletOptional = config.public.localBoostDeveloperMode === 'skip-wallet';
  const previewLocked = boostFormPreviewLocked({
    walletOptional,
    railSupported: isBoostRailSupported(paymentRail, config.public.valueForValue.rails),
    canPay: selectedCanPay,
  });
  const submitDisabled = signedOutCreatorBoost
    ? isSubmitting || previewLocked
    : isSubmitting ||
      previewLocked ||
      totalAmountZeroOrLess ||
      agreementBlocked ||
      (!selectedCanPay && !walletOptional);
  const showFormInputs = recipientStatuses.length === 0;
  const liveSummary =
    recipientStatuses.length > 0
      ? boostSendSummary(
          recipientStatuses.map((recipient) => ({
            amountSats: recipient.final_amount,
            id: recipient.id,
            phase:
              recipient.status === 'success' || recipient.status === 'failed'
                ? recipient.status
                : recipient.status === 'paying'
                  ? 'paying'
                  : undefined,
          }))
        )
      : null;
  const shownSummary = liveSummary ?? shownSummaryRef.current;
  const summaryOpen = shownSummary !== null;
  const isSuccess = shownSummary?.outcome === 'success';

  const onDonationSuccessCalledRef = useRef(false);
  useEffect(() => {
    if (isSuccess && onDonationSuccess !== undefined && !onDonationSuccessCalledRef.current) {
      onDonationSuccessCalledRef.current = true;
      onDonationSuccess();
    }
  }, [isSuccess, onDonationSuccess]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = (): void => {
      setReduceMotion(media.matches);
    };
    sync();
    media.addEventListener('change', sync);
    return () => {
      media.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (liveSummary !== null) {
      shownSummaryRef.current = liveSummary;
    }
    if (recipientStatuses.length === 0) {
      shownSummaryRef.current = null;
      celebratedSuccessRef.current = false;
      setFireworksVisible(false);
      sentSnapshotRef.current = null;
    }
  }, [liveSummary, recipientStatuses.length]);

  useEffect(() => {
    if (shownSummary?.outcome !== 'success' || celebratedSuccessRef.current) {
      return;
    }
    celebratedSuccessRef.current = true;
    if (!reduceMotion) {
      setFireworksVisible(true);
    }
  }, [reduceMotion, shownSummary?.outcome]);

  if (paymentRecipients.length === 0) {
    return <>{noRecipientsFallback ?? null}</>;
  }

  const showKeysendWarning =
    showFormInputs &&
    lightningKeysendWarningApplies({
      state: paymentMethods.selected?.state ?? BOOST_PAYMENT_STATE_CHECKING,
      recipientTypes: keysendRecipientTypes,
    });

  const snapshot = sentSnapshotRef.current;
  const summaryAmount =
    snapshot !== null
      ? snapshot.amount
      : boostPaymentScope === 'app_only'
        ? totalAmountToApp
        : totalAmountToCreator;
  const denominationKey = boostRailDenominationKey(
    boostPaymentScope === 'app_only' ? 'lightning' : (selectedValueKey ?? 'lightning')
  );
  const denomination =
    denominationKey === null ? '' : tValue(denominationKey.replace(/^value\./, ''));
  const selectedMethodLabel =
    paymentMethods.selected !== null ? t(paymentMethods.selected.labelKey) : '';

  const onSubmitBoost = (): void => {
    sentSnapshotRef.current = {
      amount: effectiveTotal,
      message: paymentFields.message,
      senderName: paymentFields.yourName,
    };
    void handleSubmitBoost();
  };

  return (
    <div className={styles.donateSuccessWrapper}>
      {fireworksVisible ? (
        <BoostFireworks
          onFinished={() => {
            setFireworksVisible(false);
          }}
        />
      ) : null}
      <FormStack className={styles.formWrapper}>
        <>
          {showMediaHeader && channel ? <MediaHeaderMini channel={channel} item={item} /> : null}
          {agreementBlocked && showFormInputs ? (
            <>
              <p>{t('boosts_agreement.stopped')}</p>
              <Button
                onClick={() => {
                  router.push(ROUTES.BOOSTS_AGREEMENT);
                }}
                variant="secondary"
              >
                {t('boosts_agreement.open')}
              </Button>
            </>
          ) : null}
          {showFormInputs && (
            <>
              {buttonTabs.length > 1 && (
                <ChipRow
                  ariaLabel={tValue('payment_methods.methods_label')}
                  items={buttonTabs.map((tab) => ({
                    key: tab.key,
                    label: tab.label,
                  }))}
                  onSelect={(key) => {
                    const tab = buttonTabs.find((item) => item.key === key);
                    tab?.onClick();
                  }}
                  selectedKey={selectedKey}
                  testId="boost-rail-services"
                />
              )}
              <BoostPaymentMethodRow
                hideMethodChips={buttonTabs.length > 1}
                model={paymentMethods}
                onSetup={openValueForValueSetup}
              />
              <BoostFormFields
                totalAmountToCreator={totalAmountToCreator}
                totalAmountToApp={totalAmountToApp}
                setTotalAmountToCreator={setTotalAmountToCreator}
                setTotalAmountToApp={setTotalAmountToApp}
                selectedValueKey={selectedValueKey}
                denominationTypeKeyOverride={boostPaymentScope === 'app_only' ? 'lightning' : null}
                isSubmitting={isSubmitting}
                hasStatusUpdates={hasStatusUpdates}
                showCreatorInput={showCreatorInput}
                showAppInput={showAppInput}
                showNameAndMessage={showNameAndMessage}
                yourName={yourName}
                setYourName={setYourName}
                message={message}
                setMessage={setMessage}
                messageMaxLength={messageMaxLength}
                mbrssV1MessageFieldBlocked={mbrssV1MessageFieldBlocked}
                mbrssV1MessageLoading={mbrssV1MessageLoading}
                mbrssV1CapabilityFailed={mbrssV1CapabilityFailed}
                mbrssV1SenderBlockedPreflightMessage={mbrssV1SenderBlockedPreflightMessage}
                thresholdPreferredCurrency={mbrssV1PreferredCurrency}
                thresholdConversionEndpointUrl={mbrssV1ConversionEndpointUrl}
                sourceCurrencyCode={sourceAmountCurrencyCode}
                tValue={tValue}
                tMisc={tMisc}
                brandName={config.public.brand.name}
                metaBoost={metaBoost}
                isLoggedIn={loggedInAccount !== null}
                previewLocked={previewLocked}
                showHowThisWorks={showHowThisWorks}
                onToggleHowThisWorks={
                  showNameAndMessage ? () => setShowHowThisWorks((s) => !s) : undefined
                }
                howThisWorksContent={
                  <BoostHowThisWorks
                    hasLnaddressRecipient={hasLnaddressRecipient}
                    hasNodeRecipient={hasNodeRecipient}
                    metaBoost={metaBoost}
                    termsOfServiceUrl={
                      mbrssV1CapabilityStatus === 'success' ? mbrssV1TermsOfServiceUrl : null
                    }
                  />
                }
              />
              {!showNameAndMessage && (
                <BoostMessageNotice
                  tValue={tValue}
                  tMisc={tMisc}
                  isAppDonate={boostPaymentScope === 'app_only'}
                />
              )}
              <div className={styles.moreInfo}>
                <BoostRecipientInfo
                  channel_value_recipients={channelValueRecipients}
                  item_value_recipients={itemValueRecipients}
                  app_value_recipient={appValueRecipient}
                  totalAmountToCreator={totalAmountToCreator}
                  totalAmountToApp={totalAmountToApp}
                  showAppRecipient={showAppRecipientInfo}
                />
              </div>
            </>
          )}
          {summaryOpen && shownSummary !== null ? (
            <BoostSendSummary
              amount={summaryAmount}
              denomination={denomination}
              message={snapshot?.message ?? paymentFields.message}
              methodLabel={selectedMethodLabel}
              senderName={snapshot?.senderName ?? paymentFields.yourName}
              summary={shownSummary}
              tMisc={tMisc}
              tValue={tValue}
            />
          ) : null}
          <BoostRecipientStatusList
            onRetryRecipient={
              summaryOpen && shownSummary !== null && shownSummary.outcome !== 'success'
                ? (recipientId) => {
                    void handleRetryBoost(recipientId);
                  }
                : undefined
            }
            recipientStatuses={recipientStatuses}
            retryDisabled={isSubmitting}
            selectedValueKey={boostPaymentScope === 'app_only' ? 'lightning' : selectedValueKey}
            tValue={tValue}
          />
          {isSuccess && hasSuccessOverride && (
            <div className={styles.donateSuccessBlock}>
              <p className={styles.donateSuccessThankYou}>{tDonate('success_thank_you')}</p>
              <p className={styles.donateSuccessMessage}>
                {tDonate('success_message', { brand_name: config.public.brand.name })}
              </p>
            </div>
          )}
          {showKeysendWarning ? (
            <p data-testid="boost-keysend-warning" role="status">
              {t('value.payment_methods.keysend_warning')}
            </p>
          ) : null}
          <ModalActions>
            {summaryOpen && shownSummary !== null ? (
              shownSummary.outcome === 'success' ? (
                hasSuccessOverride ? (
                  <Button onClick={successPrimaryButtonOnClick}>{successPrimaryButtonLabel}</Button>
                ) : (
                  <Button onClick={() => setModalBoost({ channel: null, item: null })}>
                    {tMisc('done')}
                  </Button>
                )
              ) : (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => setModalBoost({ channel: null, item: null })}
                  >
                    {tMisc('close')}
                  </Button>
                  <Button
                    disabled={isSubmitting}
                    isLoading={isSubmitting}
                    onClick={() => {
                      void handleRetryBoost();
                    }}
                  >
                    {tValue('boost_messages.retry_all_failed')}
                  </Button>
                </>
              )
            ) : (
              <>
                <Button
                  variant="secondary"
                  disabled={previewLocked}
                  onClick={() => setModalBoost({ channel: null, item: null })}
                >
                  {tMisc('cancel')}
                </Button>
                <Button onClick={onSubmitBoost} isLoading={isSubmitting} disabled={submitDisabled}>
                  {tMisc('submit')}
                </Button>
              </>
            )}
          </ModalActions>
        </>
      </FormStack>
    </div>
  );
};
