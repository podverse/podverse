import Constants from 'expo-constants';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { DTOValueForValueAgreement } from '@podverse/helpers';
import {
  getValueForValueAgreementChoice,
  isValueForValueAgreementAllowed,
  VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE,
} from '@podverse/helpers/boostsAgreement';
import { getErrorCode, getErrorResponseBodyCode } from '@podverse/helpers/error';
import { request } from '@podverse/helpers-requests';
import type {
  BoostPaymentProvider,
  ManualBoostRecipientEvent,
  ManualBoostRecipientInput,
} from '@podverse/v4v-btc-ln';
import { boostFieldsForPayment, boostRailDenominationKey } from '@podverse/v4v-helpers';
import type { MetaBoost } from '@podverse/v4v-metaboost';
import {
  fetchMbrssV1BoostCapability,
  fetchMbV1BoostCapability,
  localBoostSkipTotalMsat,
  postMbrssV1BoostAfterLargestSplit,
  resolveBoostExecutionStrategy,
  resolveMetaBoostFromApiValueMetadata,
  shouldSkipLightningForMetaboostPost,
} from '@podverse/v4v-metaboost';

import { requestWithMobileAuthRefresh, useAuth } from '../../auth';
import { recordValueForValueAgreementChoice } from '../../auth/syncAccountPrefs';
import { getMobileConfig } from '../../config';
import type { MobileBoostFailureCopy } from '../../lib/boost/mobileBoostFailureCopy';
import { mobileBoostFailureCopy } from '../../lib/boost/mobileBoostFailureCopy';
import { mobileBoostMessageMaxLength } from '../../lib/boost/mobileBoostMessageLimit';
import { mobileBoostPostNotice } from '../../lib/boost/mobileBoostPostNotice';
import type {
  MobileBoostValueBlock,
  MobileBoostValueRecipient,
} from '../../lib/boost/mobileBoostRecipients';
import {
  largeBoostConfirmation,
  largeBoostSendPhase,
  lightningRecipientsForBoost,
  manualBoostRecipientsFromLightning,
  parseBoostSatsAmount,
} from '../../lib/boost/mobileBoostRecipients';
import { runMobileManualBoost } from '../../lib/boost/runMobileManualBoost';
import { mobileBrandName } from '../../lib/mobileBrandName';
import { useAccessTier } from '../../membership/useAccessTier';
import { isOfflineModeEnabled } from '../../prefs/offlineMode';
import {
  getRememberedBoostAmount,
  getRememberedBoostSenderName,
  writeRememberedBoostAmount,
  writeRememberedBoostSenderName,
} from '../../v4v/boostFormPreference';
import { nwcPaymentMethodAdapter } from '../../v4v/nwc/nwcController';
import type { BoostSetupDraft } from './boostFormModel';
import {
  boostSheetAgreementPhase,
  boostSheetDraftAction,
  boostSheetSubmitStop,
} from './boostFormModel';
import type { BoostSheetTarget } from './BoostSheet';

export type BoostSheetCapabilityStatus =
  'idle' | 'loading' | 'unavailable' | 'sender_blocked' | 'ready';

export type BoostSheetNotice =
  | { kind: 'offline' }
  | { kind: 'rate_limited'; retryAfterMs: number }
  | { kind: 'rate_limit_unavailable' }
  | { kind: 'metaboost_offline' }
  | { kind: 'sender_blocked'; detail: string | null }
  | { kind: 'owner_terms'; detail: string | null }
  | { kind: 'post_failed'; detail: string | null };

export type BoostSheetRecipientStatus = {
  attemptLines: readonly string[];
  failure: MobileBoostFailureCopy | null;
  phase: 'failed' | 'paying' | 'success';
};

export type LargeBoostPrompt = {
  amount: number;
  denominationKey: string;
  recipientName: string;
};

type BoostSheetPayment = {
  rail: string;
  railCanPay: boolean;
  walletCanPay: boolean;
};

type AgreementLoad = 'idle' | 'loading' | 'ready' | 'error';

type StoredCapability = {
  appliedKey: string | null;
  messageCharLimit: number | null;
  senderBlockMessage: string | null;
  status: 'ready' | 'sender_blocked' | 'unavailable';
  termsOfServiceUrl: string | null;
};

const EMPTY_CAPABILITY: StoredCapability = {
  appliedKey: null,
  messageCharLimit: null,
  senderBlockMessage: null,
  status: 'unavailable',
  termsOfServiceUrl: null,
};

/** Used when this build skips the wallet. Those methods are not called on that path. */
const skippedLightningProvider: BoostPaymentProvider = {
  payInvoice: async (): Promise<string> => {
    throw new Error('The wallet could not complete this payment.');
  },
  keysend: async () => {
    throw new Error('The wallet could not complete this payment.');
  },
};

const isValueForValueAgreementRequiredError = (error: unknown): boolean =>
  getErrorResponseBodyCode(error) === VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE ||
  getErrorCode(error) === VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE;

const toValueRecipient = (recipient: {
  address: string;
  custom_key?: string | null;
  custom_value?: string | null;
  name?: string | null;
  split: number;
  type: string;
}): MobileBoostValueRecipient => ({
  address: recipient.address,
  customKey: recipient.custom_key ?? null,
  customValue: recipient.custom_value ?? null,
  name: recipient.name ?? null,
  split: recipient.split,
  type: recipient.type,
});

const valueBlocksForTarget = (
  target: BoostSheetTarget
): {
  channelValues: MobileBoostValueBlock[];
  itemValues: MobileBoostValueBlock[] | null;
} => {
  const channelValues = (target.channel.channel_values ?? []).map((value) => ({
    type: value.type,
    recipients: value.channel_value_recipients.map(toValueRecipient),
  }));
  if (target.item === null) {
    return { channelValues, itemValues: null };
  }
  return {
    channelValues,
    itemValues: (target.item.item_values ?? []).map((value) => ({
      type: value.type,
      recipients: value.item_value_recipients.map(toValueRecipient),
    })),
  };
};

/** Lightning recipients on the target. An item with lightning rows replaces the channel rows. */
export const lightningValueRecipientsForTarget = (
  target: BoostSheetTarget
): MobileBoostValueRecipient[] => {
  return lightningRecipientsForBoost(valueBlocksForTarget(target));
};

/** Split amounts for the lightning rows on screen and for submit. */
export const manualLightningRowsForTarget = (
  target: BoostSheetTarget,
  amount: string
): ManualBoostRecipientInput[] => {
  return manualBoostRecipientsFromLightning(
    lightningValueRecipientsForTarget(target),
    parseBoostSatsAmount(amount) ?? 0
  );
};

const usesMbV1Capability = (metaBoost: MetaBoost): boolean => {
  return metaBoost.standard === 'mb-v1' || metaBoost.node.includes('/standard/mb-v1/');
};

const sliceMessage = (value: string, maxLength: number | undefined): string => {
  if (typeof maxLength !== 'number' || value.length <= maxLength) {
    return value;
  }
  return value.slice(0, maxLength);
};

const trimmedLabel = (value: string | null | undefined): string => {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim();
};

/** Episode title when the sheet has an item; otherwise the channel title. */
const boostSheetRecipientName = (target: BoostSheetTarget): string => {
  const itemTitle = trimmedLabel(target.item?.title);
  if (itemTitle !== '') {
    return itemTitle;
  }
  return trimmedLabel(target.channel.title);
};

const appVersionFromExpo = (): string | null => {
  const version = Constants.expoConfig?.version;
  if (typeof version !== 'string' || version.trim() === '') {
    return null;
  }
  return version;
};

/**
 * Send state for the boost sheet. Lightning pays through the selected payment method.
 * A signed-out listener does not pay. The name and message stay locked until the account
 * snapshot is loaded. A signed-in payment carries the field values, including blanks.
 */
export type BoostSheetSendPayment = {
  rail: string;
  methodKey: string | null;
};

export function useBoostSheetSend(target: BoostSheetTarget | null, payment: BoostSheetSendPayment) {
  const { account, accessToken, clearSession, refreshToken, setAccount, setTokens, status } =
    useAuth();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const [amount, setAmountState] = useState(() =>
    getRememberedBoostAmount(payment.rail, payment.methodKey)
  );
  const [amountInvalid, setAmountInvalid] = useState(false);
  const [senderName, setSenderNameState] = useState(() => getRememberedBoostSenderName());
  const [message, setMessageState] = useState('');
  const [submitBusy, setSubmitBusy] = useState(false);
  const [notice, setNotice] = useState<BoostSheetNotice | null>(null);
  const [statuses, setStatuses] = useState<Record<string, BoostSheetRecipientStatus>>({});
  const [showBack, setShowBack] = useState(false);
  const [notAvailableVisible, setNotAvailableVisible] = useState(false);
  const [loginRequiredVisible, setLoginRequiredVisible] = useState(false);
  const [largeBoostPrompt, setLargeBoostPrompt] = useState<LargeBoostPrompt | null>(null);
  const [storedCapability, setStoredCapability] = useState<StoredCapability>(EMPTY_CAPABILITY);
  const [trackedCapabilityKey, setTrackedCapabilityKey] = useState<string | null>(null);
  const [agreementLoad, setAgreementLoad] = useState<AgreementLoad>('idle');
  const [agreementVersion, setAgreementVersion] = useState('');
  const [agreementPayload, setAgreementPayload] = useState<DTOValueForValueAgreement | null>(null);
  const [awaitingAgreement, setAwaitingAgreement] = useState(false);
  const [agreementPrompt, setAgreementPrompt] = useState(false);
  const [agreementSaveErrorKey, setAgreementSaveErrorKey] = useState<string | null>(null);

  const generationRef = useRef(0);
  const nameEditedRef = useRef(false);
  const submitBusyRef = useRef(false);
  const largeBoostConfirmedRef = useRef(false);
  const largeBoostPromptOpenRef = useRef(false);
  const pendingBoostPaymentRef = useRef<BoostSheetPayment | null>(null);
  const statusesRef = useRef<Record<string, BoostSheetRecipientStatus>>({});
  const noticeRef = useRef<BoostSheetNotice | null>(null);
  const metaboostWaitRef = useRef<(() => void) | null>(null);
  const setupDraftRef = useRef<BoostSetupDraft | null>(null);
  const agreementDecisionRef = useRef(false);
  const valueAgreementRequiredRef = useRef(false);
  const agreementRequestRef = useRef(0);
  const agreementPromptRef = useRef(false);
  const authDepsRef = useRef({ accessToken, clearSession, refreshToken, setTokens });
  const statusRef = useRef(status);
  const accountPresentRef = useRef(account !== null);
  const loadAgreementRef = useRef<() => void>(() => {});

  authDepsRef.current = { accessToken, clearSession, refreshToken, setTokens };
  statusRef.current = status;
  accountPresentRef.current = account !== null;
  agreementPromptRef.current = agreementPrompt;

  const channelId = target?.channel.id_text ?? '';
  const itemId = target?.item?.id_text ?? '';
  const paymentRail = payment.rail;
  const paymentMethodKey = payment.methodKey;
  const paymentRef = useRef(payment);
  paymentRef.current = payment;
  const lastPaymentRef = useRef({ methodKey: paymentMethodKey, rail: paymentRail });
  const metaBoostDto = target?.channel.channel_meta_boost ?? null;
  const metaBoostNode = metaBoostDto?.node ?? null;
  const metaBoostStandard = metaBoostDto?.standard ?? null;
  const metaBoost = useMemo(() => {
    if (metaBoostNode === null) {
      return null;
    }
    const resolved = resolveMetaBoostFromApiValueMetadata({
      node: metaBoostNode,
      standard: metaBoostStandard,
    });
    return resolved === null ? null : resolved.metaBoost;
  }, [metaBoostNode, metaBoostStandard]);

  const senderGuid =
    account !== null && typeof account.sender_guid === 'string' && account.sender_guid.trim() !== ''
      ? account.sender_guid.trim()
      : null;

  const capabilityRequestKey =
    metaBoost !== null && account !== null && senderGuid !== null
      ? `${channelId}|${itemId}|${senderGuid}|${metaBoost.standard ?? ''}|${metaBoost.node}`
      : null;
  if (capabilityRequestKey !== trackedCapabilityKey) {
    setTrackedCapabilityKey(capabilityRequestKey);
    setStoredCapability((current) => (current === EMPTY_CAPABILITY ? current : EMPTY_CAPABILITY));
  }

  const capabilityStatus: BoostSheetCapabilityStatus =
    capabilityRequestKey === null
      ? 'idle'
      : storedCapability.appliedKey !== capabilityRequestKey
        ? 'loading'
        : storedCapability.status;
  const senderBlockMessage =
    capabilityStatus === 'sender_blocked' ? storedCapability.senderBlockMessage : null;
  const termsUrl =
    (capabilityStatus === 'ready' || capabilityStatus === 'sender_blocked') &&
    storedCapability.termsOfServiceUrl !== null &&
    storedCapability.termsOfServiceUrl.trim() !== ''
      ? storedCapability.termsOfServiceUrl.trim()
      : null;

  const messageLimitInput = (() => {
    switch (capabilityStatus) {
      case 'idle':
        return { messageCharLimit: null, status: 'idle' as const };
      case 'loading':
        return { messageCharLimit: null, status: 'loading' as const };
      case 'unavailable':
        return { messageCharLimit: null, status: 'error' as const };
      case 'ready':
      case 'sender_blocked':
        return {
          messageCharLimit: storedCapability.messageCharLimit,
          status: 'success' as const,
        };
    }
  })();
  const messageMaxLength = mobileBoostMessageMaxLength(metaBoost !== null, messageLimitInput);
  const messageEditable =
    account !== null &&
    !submitBusy &&
    capabilityStatus !== 'loading' &&
    capabilityStatus !== 'unavailable' &&
    capabilityStatus !== 'sender_blocked';
  const hasMetaBoost = metaBoost !== null;
  const skipsLightningPayment = shouldSkipLightningForMetaboostPost({
    paymentSkipped: getMobileConfig().localBoostSkipPayment,
    shouldPost:
      capabilityStatus === 'ready' &&
      metaBoost !== null &&
      resolveBoostExecutionStrategy(metaBoost).shouldUseMbrssV1,
    hasMetaBoostTarget: metaBoost !== null,
    senderGuid,
  });
  const accountReady = status === 'authenticated' && account !== null;
  const accountPresent = account !== null;
  const agreementChoice =
    account !== null && accountReady && agreementVersion !== ''
      ? getValueForValueAgreementChoice(account.account_settings ?? null, agreementVersion)
      : null;
  const agreementAllowed =
    account !== null && accountReady && agreementVersion !== ''
      ? isValueForValueAgreementAllowed(account.account_settings ?? null, agreementVersion)
      : false;
  const agreementPhase = boostSheetAgreementPhase({
    accountReady,
    awaiting: awaitingAgreement,
    choice: agreementChoice,
    load: agreementLoad,
    prompt: agreementPrompt,
    version: agreementVersion,
  });

  const setSheetNotice = (next: BoostSheetNotice | null): void => {
    noticeRef.current = next;
    setNotice(next);
  };

  const resolveMetaboostWait = (): void => {
    const resolve = metaboostWaitRef.current;
    metaboostWaitRef.current = null;
    resolve?.();
  };

  const replaceStatuses = (next: Record<string, BoostSheetRecipientStatus>): void => {
    statusesRef.current = next;
    setStatuses(next);
  };

  loadAgreementRef.current = () => {
    if (statusRef.current !== 'authenticated' || !accountPresentRef.current) {
      return;
    }
    const requestId = agreementRequestRef.current + 1;
    agreementRequestRef.current = requestId;
    const promptOpen = agreementPromptRef.current;
    if (promptOpen) {
      setAgreementSaveErrorKey(null);
    } else {
      setAgreementLoad('loading');
    }
    void requestWithMobileAuthRefresh(authDepsRef.current, (api) =>
      api.reqLegalValueForValueAgreement()
    ).then(
      (data) => {
        if (agreementRequestRef.current !== requestId) {
          return;
        }
        const version = typeof data.version === 'string' ? data.version : '';
        setAgreementPayload(data);
        setAgreementVersion(version);
        setAgreementLoad('ready');
        setAgreementSaveErrorKey(null);
      },
      () => {
        if (agreementRequestRef.current !== requestId) {
          return;
        }
        if (agreementPromptRef.current) {
          setAgreementSaveErrorKey('errors.generic');
          return;
        }
        setAgreementPayload(null);
        setAgreementVersion('');
        setAgreementLoad('error');
      }
    );
  };

  useEffect(() => {
    largeBoostConfirmedRef.current = false;
    largeBoostPromptOpenRef.current = false;
    pendingBoostPaymentRef.current = null;
    setLargeBoostPrompt(null);

    const action = boostSheetDraftAction(setupDraftRef.current, channelId, itemId);
    if (action === 'hold') {
      return;
    }
    const draft = action === 'apply' ? setupDraftRef.current : null;
    setupDraftRef.current = null;

    const generation = generationRef.current + 1;
    generationRef.current = generation;
    nameEditedRef.current = action === 'apply';
    submitBusyRef.current = false;
    statusesRef.current = {};
    setStatuses({});
    setAmountState(draft?.amount ?? getRememberedBoostAmount(paymentRail, paymentMethodKey));
    setMessageState(draft?.message ?? '');
    setAmountInvalid(false);
    setSubmitBusy(false);
    setShowBack(false);
    setNotAvailableVisible(false);
    setLoginRequiredVisible(false);
    setSenderNameState(draft?.senderName ?? getRememberedBoostSenderName());
    noticeRef.current = null;
    setNotice(null);
    if (action === 'reset') {
      setAwaitingAgreement(false);
      setAgreementPrompt(false);
      setAgreementSaveErrorKey(null);
    }
    const resolveWait = metaboostWaitRef.current;
    metaboostWaitRef.current = null;
    resolveWait?.();
  }, [channelId, itemId]);

  useEffect(() => {
    const previous = lastPaymentRef.current;
    if (previous.rail === paymentRail && previous.methodKey === paymentMethodKey) {
      return;
    }
    lastPaymentRef.current = { methodKey: paymentMethodKey, rail: paymentRail };
    if (setupDraftRef.current !== null) {
      return;
    }
    setAmountState(getRememberedBoostAmount(paymentRail, paymentMethodKey));
    setAmountInvalid(false);
  }, [paymentMethodKey, paymentRail]);

  useEffect(() => {
    if (typeof messageMaxLength !== 'number') {
      return;
    }
    setMessageState((previous) => sliceMessage(previous, messageMaxLength));
  }, [messageMaxLength]);

  useEffect(() => {
    if (status !== 'authenticated') {
      agreementRequestRef.current += 1;
      setAgreementLoad('idle');
      setAgreementVersion('');
      setAgreementPayload(null);
      return;
    }
    if (!accountPresent) {
      agreementRequestRef.current += 1;
      setAgreementLoad('loading');
      return;
    }
    loadAgreementRef.current();
  }, [accountPresent, status]);

  useEffect(() => {
    if (capabilityRequestKey === null || metaBoost === null || senderGuid === null) {
      setStoredCapability((current) => (current === EMPTY_CAPABILITY ? current : EMPTY_CAPABILITY));
      return;
    }
    const generation = generationRef.current;
    const requestKey = capabilityRequestKey;
    const node = metaBoost.node;
    const useMbV1 = usesMbV1Capability(metaBoost);
    let cancelled = false;
    setStoredCapability((current) => (current === EMPTY_CAPABILITY ? current : EMPTY_CAPABILITY));
    const pending = useMbV1
      ? fetchMbV1BoostCapability(node, { senderGuid })
      : fetchMbrssV1BoostCapability(node, { senderGuid });
    void pending.then(
      (result) => {
        if (cancelled || generationRef.current !== generation) {
          return;
        }
        const terms = result.termsOfServiceUrl.trim();
        setStoredCapability({
          appliedKey: requestKey,
          messageCharLimit: result.messageCharLimit,
          senderBlockMessage: result.senderBlocked ? result.senderBlockMessage : null,
          status: result.senderBlocked ? 'sender_blocked' : 'ready',
          termsOfServiceUrl: terms === '' ? null : terms,
        });
      },
      () => {
        if (cancelled || generationRef.current !== generation) {
          return;
        }
        setStoredCapability({
          appliedKey: requestKey,
          messageCharLimit: null,
          senderBlockMessage: null,
          status: 'unavailable',
          termsOfServiceUrl: null,
        });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [capabilityRequestKey, metaBoost, senderGuid]);

  const setAmount = (next: string): void => {
    setAmountState(next);
    setAmountInvalid(false);
    void writeRememberedBoostAmount(paymentRef.current.rail, paymentRef.current.methodKey, next);
  };

  const setSenderName = (next: string): void => {
    nameEditedRef.current = true;
    setSenderNameState(next);
    void writeRememberedBoostSenderName(next);
  };

  const setMessage = (next: string): void => {
    setMessageState(sliceMessage(next, messageMaxLength));
  };

  const dismissNotice = (): void => {
    setSheetNotice(null);
    resolveMetaboostWait();
  };

  const dismissNotAvailable = (): void => {
    setNotAvailableVisible(false);
  };

  const dismissLoginRequired = (): void => {
    setLoginRequiredVisible(false);
  };

  const goBack = (): void => {
    replaceStatuses({});
    setShowBack(false);
    setSheetNotice(null);
    resolveMetaboostWait();
  };

  const holdBoostSetupDraft = (draft: BoostSetupDraft): void => {
    setupDraftRef.current = draft;
  };

  const retryAgreement = (): void => {
    loadAgreementRef.current();
  };

  const reviewAgreement = (): void => {
    setAwaitingAgreement(false);
    setAgreementPrompt(true);
  };

  const onAgreementDecision = (accepted: boolean): void => {
    if (agreementDecisionRef.current) {
      return;
    }
    if (accepted && agreementPayload === null) {
      return;
    }
    agreementDecisionRef.current = true;
    setAgreementSaveErrorKey(null);
    void recordValueForValueAgreementChoice({
      accepted,
      auth: authDepsRef.current,
      setAccount,
    })
      .then(() => {
        setAgreementPrompt(false);
        setAwaitingAgreement(false);
      })
      .catch(() => {
        setAgreementSaveErrorKey('errors.generic');
      })
      .finally(() => {
        agreementDecisionRef.current = false;
      });
  };

  const dismissLargeBoost = (): void => {
    largeBoostConfirmedRef.current = false;
    largeBoostPromptOpenRef.current = false;
    pendingBoostPaymentRef.current = null;
    setLargeBoostPrompt(null);
  };

  const submit = (payment: BoostSheetPayment): void => {
    if (submitBusyRef.current) {
      return;
    }
    const confirmed = largeBoostConfirmedRef.current;
    largeBoostConfirmedRef.current = false;
    const phase = largeBoostSendPhase({
      amountText: amount,
      confirmed,
      promptOpen: largeBoostPromptOpenRef.current,
      rail: payment.rail,
    });
    if (phase === 'ignore') {
      return;
    }
    if (phase === 'prompt') {
      const confirmation = largeBoostConfirmation(payment.rail);
      const denominationKey = boostRailDenominationKey(payment.rail);
      const parsedAmount = confirmation?.unit === 'sat' ? parseBoostSatsAmount(amount) : null;
      if (
        target !== null &&
        confirmation !== null &&
        denominationKey !== null &&
        parsedAmount !== null
      ) {
        pendingBoostPaymentRef.current = payment;
        largeBoostPromptOpenRef.current = true;
        setLargeBoostPrompt({
          amount: parsedAmount,
          denominationKey,
          recipientName: boostSheetRecipientName(target),
        });
      }
      return;
    }
    const recipients = target === null ? [] : manualLightningRowsForTarget(target, amount);
    const stop = boostSheetSubmitStop({
      accountReady,
      agreementAllowed,
      agreementLoad,
      agreementVersion,
      amountParsed: parseBoostSatsAmount(amount) !== null,
      busy: submitBusy,
      hasRecipients: recipients.length > 0,
      loginDenied: !evaluateFeature('boost').allowed,
      offline: isOfflineModeEnabled(),
      railCanPay: payment.railCanPay,
      skipPayment: skipsLightningPayment,
      tierKnown: isTierKnown,
      walletCanPay: payment.walletCanPay,
    });
    if (stop !== null) {
      switch (stop) {
        case 'busy':
        case 'wallet':
          return;
        case 'login':
          setLoginRequiredVisible(true);
          return;
        case 'agreement_wait':
          setAwaitingAgreement(true);
          return;
        case 'agreement_required':
          setAwaitingAgreement(false);
          setAgreementSaveErrorKey(null);
          setAgreementPrompt(true);
          return;
        case 'rail_unavailable':
        case 'no_recipients':
          setNotAvailableVisible(true);
          return;
        case 'offline':
          setSheetNotice({ kind: 'offline' });
          return;
        case 'amount':
          setAmountInvalid(true);
          return;
      }
    }
    if (target === null) {
      setNotAvailableVisible(true);
      return;
    }

    const payingTarget = target;
    const generation = generationRef.current;
    const paymentFields = boostFieldsForPayment(account !== null, senderName, message);
    const capturedSenderGuid = senderGuid;
    const capturedMetaBoost = metaBoost;
    const capturedHttpMessaging = capabilityStatus === 'ready';
    const appName = mobileBrandName();
    const appVersion = appVersionFromExpo();
    const feedGuid = payingTarget.channel.podcast_guid;
    const feedTitle = payingTarget.channel.title;
    const itemGuid = typeof payingTarget.item?.guid === 'string' ? payingTarget.item.guid : null;
    const itemTitle = typeof payingTarget.item?.title === 'string' ? payingTarget.item.title : null;
    const authDeps = authDepsRef.current;
    const skipLightning = skipsLightningPayment;

    setAmountInvalid(false);
    setSheetNotice(null);
    replaceStatuses({});
    submitBusyRef.current = true;
    setSubmitBusy(true);

    const onMetaboostUnreachable = (): Promise<void> => {
      if (generationRef.current !== generation) {
        return Promise.resolve();
      }
      setSheetNotice({ kind: 'metaboost_offline' });
      return new Promise((resolve) => {
        metaboostWaitRef.current = resolve;
      });
    };

    const onRecipientEvent = (event: ManualBoostRecipientEvent): void => {
      if (generationRef.current !== generation) {
        return;
      }
      const current = statusesRef.current[event.id];
      if (event.type === 'paying') {
        replaceStatuses({
          ...statusesRef.current,
          [event.id]: {
            attemptLines: current?.attemptLines ?? [],
            failure: null,
            phase: 'paying',
          },
        });
        return;
      }
      if (event.type === 'attempt_failed') {
        replaceStatuses({
          ...statusesRef.current,
          [event.id]: {
            attemptLines: [...(current?.attemptLines ?? []), event.message],
            failure: current?.failure ?? null,
            phase: 'paying',
          },
        });
        return;
      }
      if (event.type === 'success') {
        replaceStatuses({
          ...statusesRef.current,
          [event.id]: {
            attemptLines: current?.attemptLines ?? [],
            failure: null,
            phase: 'success',
          },
        });
        return;
      }
      const failure = mobileBoostFailureCopy(event.error);
      replaceStatuses({
        ...statusesRef.current,
        [event.id]: {
          attemptLines: current?.attemptLines ?? [],
          failure,
          phase: 'failed',
        },
      });
    };

    void (async () => {
      try {
        let provider: BoostPaymentProvider;
        if (skipLightning) {
          provider = skippedLightningProvider;
        } else {
          const resolved = await nwcPaymentMethodAdapter.getPaymentProvider();
          if (generationRef.current !== generation || resolved === null) {
            return;
          }
          provider = resolved;
        }
        valueAgreementRequiredRef.current = false;
        const result = await runMobileManualBoost(
          {
            provider,
            rateLimitStatus: async () => {
              try {
                const rateStatus = await requestWithMobileAuthRefresh(authDeps, (api) =>
                  api.reqMetaboostMbrssV1MintRateLimitStatus()
                );
                return { allowed: rateStatus.allowed, retryAfterMs: rateStatus.retryAfterMs };
              } catch (error: unknown) {
                if (isValueForValueAgreementRequiredError(error)) {
                  valueAgreementRequiredRef.current = true;
                }
                throw error;
              }
            },
            postBoost: async ({ totalMsat, largestSplitSucceeded }) => {
              if (capturedMetaBoost === null) {
                return;
              }
              await postMbrssV1BoostAfterLargestSplit({
                largestSplitSucceeded,
                metaBoost: capturedMetaBoost,
                senderGuid: capturedSenderGuid,
                totalMsat,
                appName,
                ...(appVersion === null ? {} : { appVersion }),
                feedGuid,
                feedTitle,
                ...(itemGuid === null ? {} : { itemGuid }),
                ...(itemTitle === null ? {} : { itemTitle }),
                message: paymentFields.message,
                yourName: paymentFields.yourName,
                onMetaboostUnreachable,
                transport: {
                  mintAppAssertion: async ({ ingestUrl, bodyJson }) => {
                    const mint = await requestWithMobileAuthRefresh(authDeps, (api) =>
                      api.reqMetaboostMbrssV1MintAppAssertion({
                        ingest_url: ingestUrl,
                        body_json: bodyJson,
                      })
                    );
                    return {
                      authorization: mint.authorization,
                      ingestUrl: mint.ingest_url,
                    };
                  },
                  postIngest: async ({ ingestUrl, authorization, bodyJson }) => {
                    const res = await request<unknown>(ingestUrl, {
                      method: 'POST',
                      data: bodyJson,
                      headers: {
                        Authorization: authorization,
                        'Content-Type': 'application/json',
                      },
                    });
                    return res.data;
                  },
                },
              });
            },
          },
          {
            appName,
            appVersion,
            feedGuid,
            feedTitle,
            httpMessagingEnabled: capturedHttpMessaging,
            itemGuid,
            itemTitle,
            message: paymentFields.message,
            metaBoost: capturedMetaBoost,
            onMetaboostUnreachable,
            onRecipientEvent,
            recipients,
            senderGuid: capturedSenderGuid,
            senderName: paymentFields.yourName,
            skipLightningPayment: skipLightning,
            skipTotalMsat: localBoostSkipTotalMsat(parseBoostSatsAmount(amount) ?? 0) ?? undefined,
          }
        );

        if (generationRef.current !== generation) {
          valueAgreementRequiredRef.current = false;
          return;
        }
        if (result.outcome === 'rate_limited') {
          setSheetNotice({ kind: 'rate_limited', retryAfterMs: result.retryAfterMs });
          return;
        }
        if (result.outcome === 'rate_limit_check_failed') {
          if (valueAgreementRequiredRef.current) {
            valueAgreementRequiredRef.current = false;
            setAwaitingAgreement(false);
            setAgreementSaveErrorKey(null);
            setAgreementPrompt(true);
            return;
          }
          setSheetNotice({ kind: 'rate_limit_unavailable' });
          return;
        }
        if (result.postError !== null) {
          if (isValueForValueAgreementRequiredError(result.postError)) {
            setAwaitingAgreement(false);
            setAgreementSaveErrorKey(null);
            setAgreementPrompt(true);
          } else {
            const postNotice = mobileBoostPostNotice(result.postError);
            switch (postNotice.kind) {
              case 'capability_already_shown':
                break;
              case 'sender_blocked':
              case 'owner_terms':
              case 'post_failed':
                setSheetNotice(postNotice);
                break;
            }
          }
        }
        const rows = Object.values(statusesRef.current);
        if (rows.length > 0 && rows.every((row) => row.phase === 'failed')) {
          setShowBack(true);
        }
        if (!skipLightning && rows.some((row) => row.phase === 'success')) {
          void nwcPaymentMethodAdapter.refresh();
        }
        if (rows.some((row) => row.phase === 'success') && result.postError === null) {
          setMessageState('');
        }
      } catch {
        if (generationRef.current !== generation || noticeRef.current !== null) {
          return;
        }
        setSheetNotice({ kind: 'post_failed', detail: null });
      } finally {
        if (generationRef.current === generation) {
          submitBusyRef.current = false;
          setSubmitBusy(false);
        }
      }
    })();
  };

  const confirmLargeBoost = (): void => {
    const payment = pendingBoostPaymentRef.current;
    if (!largeBoostPromptOpenRef.current || payment === null) {
      return;
    }
    largeBoostPromptOpenRef.current = false;
    pendingBoostPaymentRef.current = null;
    largeBoostConfirmedRef.current = true;
    setLargeBoostPrompt(null);
    submit(payment);
  };

  return {
    agreementPayload,
    agreementPhase,
    agreementSaveErrorKey,
    amount,
    amountInvalid,
    capabilityStatus,
    confirmLargeBoost,
    dismissLargeBoost,
    dismissLoginRequired,
    dismissNotice,
    dismissNotAvailable,
    goBack,
    hasMetaBoost,
    holdBoostSetupDraft,
    largeBoostPrompt,
    loginRequiredVisible,
    message,
    messageEditable,
    messageMaxLength,
    notAvailableVisible,
    notice,
    onAgreementDecision,
    retryAgreement,
    reviewAgreement,
    senderBlockMessage,
    senderName,
    setAmount,
    setMessage,
    setSenderName,
    showBack,
    skipsLightningPayment,
    statuses,
    submit,
    submitBusy,
    termsUrl,
  };
}
