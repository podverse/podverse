import { useTranslations } from 'next-intl';
import type { Dispatch, SetStateAction } from 'react';
import { useCallback, useRef } from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';
import {
  getErrorCode,
  getErrorMessage,
  getErrorResponseBodyCode,
  getErrorResponseBodyMessage,
  getErrorResponseStatus,
  isValueForValueAgreementAllowed,
  VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE,
} from '@podverse/helpers';
import type { BoostPaymentProvider, ManualBoostRecipientInput } from '@podverse/v4v-btc-ln/web';
import { boostPaymentMayBeRecorded, sendManualBoost } from '@podverse/v4v-btc-ln/web';
import type { BoostPaymentMethodKey } from '@podverse/v4v-helpers';
import {
  boostPaymentMethodDisplay,
  boostRetrySendPlan,
  PROVIDER_FAILURE_PROP,
} from '@podverse/v4v-helpers';
import type { MetaBoost } from '@podverse/v4v-metaboost';
import {
  localBoostSkipTotalMsat,
  METABOOST_OWNER_TERMS_NOT_ACCEPTED_CURRENT_CODE,
  MetaboostCapabilityPreflightError,
  MetaboostOwnerTermsNotAcceptedPostError,
  MetaboostSenderBlockedPostError,
  resolveBoostExecutionStrategy,
  shouldSkipLightningForMetaboostPost,
} from '@podverse/v4v-metaboost';

import { useAccount } from '../../../contexts/Account';
import { useModals } from '../../../contexts/Modals';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useMembershipGate } from '../../../hooks/useMembershipGate';
import { weblnPaymentMethodAdapter } from '../../../utils/value/webln';
import type { BoostPaymentScope } from '../boostPaymentScope';
import { getProviderFailure } from '../payments/boostPaymentProviderFailure';
import {
  getMbrssV1PaymentDesc,
  postMbrssV1BoostMessage,
} from '../payments/mbrssV1/mbrssV1RequestMetadata';
import { postMbV1BoostMessage } from '../payments/mbV1/mbV1RequestMetadata';
import type { PaymentRecipient, RecipientStatus } from '../types.js';

type Translator = (key: string, values?: Record<string, string | number>) => string;

type BoostPaymentAppConfig = {
  public: {
    brand: {
      name: string;
    };
    legal: {
      valueForValueAgreement: {
        version: string;
      };
    };
    localBoostSkipPayment: boolean;
  };
};

type UseBoostPaymentsParams = {
  channel: DTOChannel | null;
  item: DTOItem | null;
  /** `app_only` = /donate: only Lightning + mb-v1 HTTP post, never mbrss-v1. */
  boostPaymentScope: BoostPaymentScope;
  config: BoostPaymentAppConfig;
  tValue: Translator;
  message: string;
  yourName: string;
  metaBoost: MetaBoost | null;
  paymentRecipients: PaymentRecipient[];
  toRecipientStatuses: (recipients: PaymentRecipient[]) => RecipientStatus[];
  updateRecipientStatus: (
    recipientId: string,
    status: RecipientStatus['status'],
    error?: string,
    errorRetries?: number,
    errorProviderMessage?: string,
    errorDetails?: string[] | ((prev: string[] | undefined) => string[])
  ) => void;
  recipientStatuses: RecipientStatus[];
  setRecipientStatuses: Dispatch<SetStateAction<RecipientStatus[]>>;
  setIsSubmitting: Dispatch<SetStateAction<boolean>>;
  onBoostSuccess?: () => void;
  /** mbrss-v1 HTTP POST after payment only when GET capability succeeded; Lightning still runs if false. */
  mbrssV1HttpMessagingEnabled: boolean;
  /** From `GET /auth/me` only; required to complete mbrss-v1 ingest (with sender_guid). */
  mbrssV1SenderGuid: string | null;
  /** The method that will pay, re-read at send time. Null when this rail has no method here. */
  selectedPaymentMethodKey: BoostPaymentMethodKey | null;
  onValueForValueAgreementRequired: () => void;
};

export const useBoostPayments = ({
  channel,
  item,
  boostPaymentScope,
  config,
  tValue,
  message,
  yourName,
  metaBoost,
  paymentRecipients,
  toRecipientStatuses,
  updateRecipientStatus,
  recipientStatuses,
  setRecipientStatuses,
  setIsSubmitting,
  onBoostSuccess,
  mbrssV1HttpMessagingEnabled,
  mbrssV1SenderGuid,
  selectedPaymentMethodKey,
  onValueForValueAgreementRequired,
}: UseBoostPaymentsParams) => {
  const tAuthentication = useTranslations('authentication');
  const { loggedInAccount } = useAccount();
  const { evaluateFeature } = useMembershipGate();
  const { setModalBoostMessageError, setModalBoostMintRateLimit, setModalLoginRequired } =
    useModals();
  const submitInFlightRef = useRef(false);
  const messagePostedRef = useRef(false);
  const recipientStatusesRef = useRef(recipientStatuses);
  recipientStatusesRef.current = recipientStatuses;

  const showBoostLoginRequired = (): void => {
    setModalLoginRequired({
      title: null,
      message: tAuthentication('login_required'),
    });
  };

  const creatorBoostSendDenied = (): boolean => {
    if (boostPaymentScope === 'app_only') {
      return false;
    }
    return !evaluateFeature('boost').allowed;
  };

  const paymentProviderForSelectedMethod = async (): Promise<BoostPaymentProvider | null> => {
    if (selectedPaymentMethodKey === null) {
      return null;
    }
    switch (selectedPaymentMethodKey) {
      case 'webln': {
        if (!boostPaymentMethodDisplay(weblnPaymentMethodAdapter.getState()).canPay) {
          return null;
        }
        return weblnPaymentMethodAdapter.getPaymentProvider();
      }
      case 'nwc':
        return null;
    }
  };

  const promptMetaboostUnreachable = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      setModalBoostMessageError({
        title: tValue('boost_messages.mbrss_offline_modal_title'),
        message: tValue('boost_messages.mbrss_offline_modal_body'),
        primaryActionI18nKey: 'boost_messages.mbrss_offline_continue',
        onSendAnyway: () => resolve(),
        onCancel: () => resolve(),
      });
    });
  }, [setModalBoostMessageError, tValue]);

  const largestSplitRecipientId = (recipients: PaymentRecipient[]): string | null => {
    let largest: PaymentRecipient | null = null;
    for (const recipient of recipients) {
      if (recipient.final_amount <= 0) {
        continue;
      }
      const split = recipient.normalized_split ?? recipient.split ?? 0;
      const largestSplit =
        largest === null
          ? Number.NEGATIVE_INFINITY
          : (largest.normalized_split ?? largest.split ?? 0);
      if (largest === null || split > largestSplit) {
        largest = recipient;
      }
    }
    return largest === null ? null : largest.id;
  };

  const sendPayments = async (
    desc: string | null,
    effectiveMessage: string,
    allowBlipFallback: boolean,
    shouldPostMetaboostStandard: boolean,
    useMbV1Post: boolean,
    retryOnlyId?: string,
    isRetry = false
  ) => {
    try {
      if (creatorBoostSendDenied()) {
        showBoostLoginRequired();
        return;
      }

      const postStandardMessage = async (totalMsat: number): Promise<boolean> => {
        if (metaBoost === null || mbrssV1SenderGuid === null || mbrssV1SenderGuid === '') {
          return false;
        }
        try {
          if (useMbV1Post) {
            await postMbV1BoostMessage({
              appName: config.public.brand.name,
              message: effectiveMessage,
              yourName,
              metaBoost,
              metaboostTotalMsat: totalMsat,
              senderGuid: mbrssV1SenderGuid,
              onMetaboostUnreachable: promptMetaboostUnreachable,
            });
          } else if (boostPaymentScope !== 'app_only') {
            await postMbrssV1BoostMessage({
              channel,
              item,
              appName: config.public.brand.name,
              message: effectiveMessage,
              yourName,
              metaBoost,
              metaboostTotalMsat: totalMsat,
              senderGuid: mbrssV1SenderGuid,
              largestSplitSucceeded: true,
              onMetaboostUnreachable: promptMetaboostUnreachable,
            });
          }
          messagePostedRef.current = true;
          return false;
        } catch (error: unknown) {
          if (getErrorResponseBodyCode(error) === VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE) {
            onValueForValueAgreementRequired();
            return true;
          }
          if (error instanceof MetaboostCapabilityPreflightError) {
            // Offline prompt has already been shown by request metadata helper.
          } else if (error instanceof MetaboostSenderBlockedPostError) {
            setModalBoostMessageError({
              title: tValue('boost_messages.sender_blocked_modal_title'),
              message:
                error.detailMessage.trim() !== ''
                  ? error.detailMessage
                  : tValue('boost_messages.sender_blocked_post_fallback'),
              primaryActionI18nKey: 'boost_messages.sender_blocked_modal_primary',
              onSendAnyway: () => {},
              onCancel: () => {},
            });
          } else if (error instanceof MetaboostOwnerTermsNotAcceptedPostError) {
            setModalBoostMessageError({
              title: tValue('boost_messages.owner_terms_not_accepted_modal_title'),
              message:
                error.detailMessage.trim() !== ''
                  ? error.detailMessage
                  : tValue('boost_messages.owner_terms_not_accepted_post_fallback'),
              primaryActionI18nKey: 'boost_messages.owner_terms_not_accepted_modal_primary',
              onSendAnyway: () => {},
              onCancel: () => {},
            });
          } else {
            const responseCode = getErrorResponseBodyCode(error);
            const responseMessage = getErrorResponseBodyMessage(error);
            const trimmedMessage =
              typeof responseMessage === 'string' && responseMessage.trim() !== ''
                ? responseMessage.trim()
                : null;
            const message =
              trimmedMessage !== null
                ? trimmedMessage
                : responseCode === METABOOST_OWNER_TERMS_NOT_ACCEPTED_CURRENT_CODE
                  ? tValue('boost_messages.owner_terms_not_accepted_post_fallback')
                  : tValue('boost_messages.metaboost_post_failed_fallback');
            setModalBoostMessageError({
              title: tValue('boost_messages.metaboost_post_failed_modal_title'),
              message,
              primaryActionI18nKey: 'boost_messages.metaboost_post_failed_modal_primary',
              onSendAnyway: () => {},
              onCancel: () => {},
            });
            if (process.env.NODE_ENV === 'development') {
              console.warn('MetaBoost standard post failed', error);
            }
          }
          return true;
        }
      };

      const retryPlan = isRetry
        ? boostRetrySendPlan(
            recipientStatusesRef.current
              .filter((recipient) => recipient.status === 'failed')
              .map((recipient) => recipient.id),
            messagePostedRef.current,
            retryOnlyId
          )
        : null;
      if (retryPlan !== null && retryPlan.recipientIds.length === 0) {
        return;
      }
      const recipientsToPay =
        retryPlan === null
          ? paymentRecipients
          : paymentRecipients.filter((recipient) => retryPlan.recipientIds.includes(recipient.id));
      const skipMessagePost = retryPlan?.skipMessagePost === true;

      const skipLightning = shouldSkipLightningForMetaboostPost({
        paymentSkipped: config.public.localBoostSkipPayment,
        shouldPost: shouldPostMetaboostStandard,
        hasMetaBoostTarget: metaBoost !== null,
        senderGuid: mbrssV1SenderGuid,
      });
      if (skipLightning) {
        const totalSats = paymentRecipients.reduce(
          (sum, recipient) => sum + recipient.final_amount,
          0
        );
        const totalMsat = localBoostSkipTotalMsat(totalSats);
        if (totalMsat === null) {
          return;
        }
        setRecipientStatuses(
          toRecipientStatuses(paymentRecipients).map((recipient) => ({
            ...recipient,
            status: 'success',
          }))
        );
        const anyMetaboostPostFailed = skipMessagePost
          ? false
          : await postStandardMessage(totalMsat);
        if (!anyMetaboostPostFailed) {
          onBoostSuccess?.();
        }
        return;
      }

      const provider = await paymentProviderForSelectedMethod();
      if (provider === null) {
        return;
      }

      let finalRecipientStatuses = isRetry
        ? recipientStatusesRef.current.map((recipient) =>
            recipientsToPay.some((paying) => paying.id === recipient.id)
              ? {
                  ...recipient,
                  status: 'pending' as const,
                  error: undefined,
                  errorRetries: undefined,
                  errorProviderMessage: undefined,
                  errorDetails: undefined,
                }
              : recipient
          )
        : toRecipientStatuses(paymentRecipients);
      setRecipientStatuses(finalRecipientStatuses);
      const setLocalRecipientStatus = (
        recipientId: string,
        status: RecipientStatus['status'],
        error?: string,
        errorRetries?: number,
        errorProviderMessage?: string,
        errorDetails?: string[] | ((prev: string[] | undefined) => string[])
      ) => {
        finalRecipientStatuses = finalRecipientStatuses.map((recipient) => {
          if (recipient.id !== recipientId) {
            return recipient;
          }
          const prevErrorDetails = recipient.errorDetails;
          const nextErrorDetails =
            typeof errorDetails === 'function' ? errorDetails(prevErrorDetails) : errorDetails;
          return {
            ...recipient,
            status,
            error,
            errorRetries,
            errorProviderMessage,
            errorDetails: nextErrorDetails ?? prevErrorDetails,
          };
        });
      };

      const applyRecipientFailure = (recipientId: string, error: unknown) => {
        if (process.env.NODE_ENV === 'development') {
          console.warn('Boost payment error', error);
        }
        const isTimeoutOrCancel =
          getErrorCode(error) === 'ERR_CANCELED' ||
          (error instanceof Error &&
            (error.message === 'canceled' || error.message === 'Request aborted'));
        const providerFailure = getProviderFailure(error, PROVIDER_FAILURE_PROP);
        const errorRetries =
          providerFailure !== undefined && providerFailure !== null
            ? providerFailure.retries
            : undefined;
        const responseBodyMessage = getErrorResponseBodyMessage(error);
        const errorProviderMessage =
          providerFailure !== undefined &&
          providerFailure !== null &&
          typeof providerFailure.reason === 'string' &&
          providerFailure.reason.trim() !== ''
            ? providerFailure.reason.trim()
            : typeof responseBodyMessage === 'string' && responseBodyMessage.trim() !== ''
              ? responseBodyMessage.trim()
              : undefined;
        const axiosStatus = getErrorResponseStatus(error);
        const genericByStatus =
          providerFailure !== undefined &&
          providerFailure !== null &&
          providerFailure.status !== undefined
            ? `Request failed with status code ${providerFailure.status}`
            : axiosStatus !== undefined
              ? `Request failed with status code ${axiosStatus}`
              : tValue('boost_messages.status_failed');
        let errorMessage = isTimeoutOrCancel
          ? tValue('boost_messages.invoice_timeout')
          : getErrorMessage(error, genericByStatus);
        if (errorRetries !== undefined && errorRetries > 0) {
          const attemptNumber = errorRetries + 1;
          errorMessage =
            tValue('boost_messages.retry_attempt', { number: attemptNumber }) + errorMessage;
        }
        updateRecipientStatus(
          recipientId,
          'failed',
          errorMessage,
          errorRetries,
          errorProviderMessage
        );
        setLocalRecipientStatus(
          recipientId,
          'failed',
          errorMessage,
          errorRetries,
          errorProviderMessage
        );
      };

      const recipients: ManualBoostRecipientInput[] = recipientsToPay.map((recipient) => ({
        id: recipient.id,
        valueType: recipient.type,
        recipientType: recipient.recipient_type ?? null,
        address: recipient.address,
        name: recipient.name,
        customKey: recipient.custom_key ?? null,
        customValue: recipient.custom_value ?? null,
        normalizedSplit: recipient.normalized_split,
        split: recipient.split ?? 0,
        finalAmountSats: recipient.final_amount,
      }));

      const result = await sendManualBoost({
        provider,
        recipients,
        paymentDescription: desc,
        message: effectiveMessage,
        senderName: yourName,
        allowBlipFallback,
        appName: config.public.brand.name,
        feedGuid: channel?.podcast_guid ?? undefined,
        feedTitle: channel?.title ?? undefined,
        itemGuid: item?.guid ?? undefined,
        itemTitle: item?.title ?? undefined,
        onRecipientEvent: (event) => {
          switch (event.type) {
            case 'paying':
              updateRecipientStatus(event.id, 'paying');
              setLocalRecipientStatus(event.id, 'paying');
              return;
            case 'attempt_failed':
              updateRecipientStatus(event.id, 'paying', undefined, undefined, undefined, (prev) => [
                ...(prev ?? []),
                event.message,
              ]);
              setLocalRecipientStatus(
                event.id,
                'paying',
                undefined,
                undefined,
                undefined,
                (prev) => [...(prev ?? []), event.message]
              );
              return;
            case 'success':
              updateRecipientStatus(event.id, 'success');
              setLocalRecipientStatus(event.id, 'success');
              return;
            case 'failed':
              applyRecipientFailure(event.id, event.error);
              return;
            default: {
              const unexpected: never = event;
              return unexpected;
            }
          }
        },
      });

      const anyFailed = finalRecipientStatuses.some((recipient) => recipient.status === 'failed');
      let anyMetaboostPostFailed = false;
      const largestId = largestSplitRecipientId(paymentRecipients);
      const largestSucceeded =
        largestId !== null &&
        finalRecipientStatuses.some(
          (recipient) => recipient.id === largestId && recipient.status === 'success'
        );
      const largestPaidThisRound =
        largestId !== null && recipientsToPay.some((recipient) => recipient.id === largestId);
      const largestMayBeRecorded = largestPaidThisRound
        ? boostPaymentMayBeRecorded(result)
        : largestSucceeded;
      const totalMsat = Math.max(
        0,
        Math.round(
          paymentRecipients.reduce((sum, recipient) => sum + recipient.final_amount, 0) * 1000
        )
      );

      if (
        shouldPostMetaboostStandard &&
        !skipMessagePost &&
        metaBoost !== null &&
        largestMayBeRecorded &&
        mbrssV1SenderGuid !== null &&
        mbrssV1SenderGuid !== ''
      ) {
        anyMetaboostPostFailed = await postStandardMessage(totalMsat);
      }

      if (selectedPaymentMethodKey === 'webln' && weblnPaymentMethodAdapter.refresh !== undefined) {
        await weblnPaymentMethodAdapter.refresh();
      }

      if (!anyFailed && !anyMetaboostPostFailed) {
        onBoostSuccess?.();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitBoost = async (
    omitMessage: boolean,
    retryOnlyId?: string,
    isRetry = false
  ): Promise<void> => {
    if (creatorBoostSendDenied()) {
      showBoostLoginRequired();
      return;
    }
    if (boostPaymentScope !== 'app_only') {
      const agreementVersion = config.public.legal.valueForValueAgreement.version;
      if (agreementVersion === '') {
        return;
      }
      if (
        !isValueForValueAgreementAllowed(
          loggedInAccount?.account_settings ?? null,
          agreementVersion
        )
      ) {
        onValueForValueAgreementRequired();
        return;
      }
    }
    if (submitInFlightRef.current) {
      return;
    }
    submitInFlightRef.current = true;
    const effectiveMessage = omitMessage ? '' : message;
    if (!isRetry) {
      messagePostedRef.current = false;
    }
    try {
      setIsSubmitting(true);
      const { shouldUseMbrssV1, shouldUseMbV1, allowBlipFallback } =
        resolveBoostExecutionStrategy(metaBoost);

      if ((shouldUseMbrssV1 || shouldUseMbV1) && metaBoost !== null) {
        if (mbrssV1HttpMessagingEnabled && mbrssV1SenderGuid !== null && mbrssV1SenderGuid !== '') {
          try {
            const rateStatus =
              await getApiRequestService().reqMetaboostMbrssV1MintRateLimitStatus();
            if (!rateStatus.allowed) {
              const ms = rateStatus.retryAfterMs;
              const sec = Math.ceil(ms / 1000);
              const bodyMessage =
                sec <= 90
                  ? tValue('boost_messages.mint_rate_limit_wait_seconds', { seconds: sec })
                  : tValue('boost_messages.mint_rate_limit_wait_minutes', {
                      minutes: Math.max(1, Math.ceil(ms / 60000)),
                    });
              setModalBoostMintRateLimit({ message: bodyMessage });
              setIsSubmitting(false);
              return;
            }
          } catch {
            setModalBoostMintRateLimit({
              message: tValue('boost_messages.mint_rate_limit_preflight_error'),
            });
            setIsSubmitting(false);
            return;
          }
        }
        const shouldPostMetaboostStandard = mbrssV1HttpMessagingEnabled;
        const desc = getMbrssV1PaymentDesc(effectiveMessage, config.public.brand.name);
        await sendPayments(
          desc,
          effectiveMessage,
          false,
          shouldPostMetaboostStandard,
          shouldUseMbV1,
          retryOnlyId,
          isRetry
        );
        return;
      }

      await sendPayments(
        null,
        effectiveMessage,
        allowBlipFallback,
        false,
        false,
        retryOnlyId,
        isRetry
      );
    } finally {
      submitInFlightRef.current = false;
    }
  };

  const handleSubmitBoost = async () => {
    await submitBoost(false);
  };

  const handleRetryBoost = async (onlyId?: string) => {
    await submitBoost(false, onlyId, true);
  };

  return { handleSubmitBoost, handleRetryBoost, sendPayments };
};
