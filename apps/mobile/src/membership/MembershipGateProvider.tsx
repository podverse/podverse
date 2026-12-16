import type { PropsWithChildren } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import type { AccessDenialReason } from '@podverse/helpers';
import { parseAddByRssFeedLimitRefusal, parseFollowLimitRefusal } from '@podverse/helpers-requests';

import { useAuthPrompt } from '../auth/AuthPromptContext';
import { ConfirmDialog } from '../components/feedback/ConfirmDialog';
import { getMobileConfig } from '../config';
import { subscribeFollowLimit } from './followLimitNotice';
import { mapMembershipDenial } from './membershipDenial';
import {
  followLimitDialogCopy,
  membershipGateConfirmDestination,
  membershipGateConfirmLabelKey,
  membershipGateConfirmTestID,
  membershipGateConfirmVariant,
  type MembershipGateFeatureContext,
  membershipGateMessageKeys,
  stripMailTags,
} from './membershipGateCopy';
import { useMembership } from './useMembership';

type GatePresentation = {
  featureContext: MembershipGateFeatureContext;
  reason: AccessDenialReason;
  /** Hide without clearing reason or context, so fade-out cannot swap the sentence. */
  visible: boolean;
};

/**
 * App-wide membership gate. Member-only actions stay visible; on a `membership.*` 403 the app shows
 * this confirm dialog instead of a raw error. The host provides navigation so this module never
 * imports the navigator.
 *
 * Reasons are the shared `AccessDenialReason` from `@podverse/helpers`, so this dialog and the
 * client-side `useAccessTier` checks describe a denial the same way.
 *
 * - `openGate(reason)` — show the dialog when the user attempts a gated action. The feature
 *   context is generic. `needs_account` confirms to Login. `membership_expired` confirms to
 *   Extend Membership. `needs_membership` confirms to the Membership screen with the upgrade
 *   label. `limit_reached` confirms to the Membership screen with the purchase label.
 * - `handleGateError(error, featureContext?)` — a follow-limit refusal and an Add by RSS
 *   feed-limit refusal open their own dialogs first. A membership 403 opens this dialog with
 *   the passed context, or generic when the caller omits it, and returns `true`. Any other
 *   error returns `false`. A server 403 never yields `needs_account`.
 * - An Add by RSS feed-limit refusal opens its own dialog with the limit and an Email Support
 *   action.
 * - A follow-tier refusal opens its own dialog with the sentence and a close action. There is
 *   no renew path and no email action.
 * - `runGated(action)` — await an API action; a membership 403 opens the gate (returns `undefined`),
 *   any other error rethrows.
 * - `goToMembership()` — navigate to the Membership screen. It does not open Extend Membership.
 */
export type MembershipGateContextValue = {
  openGate: (reason: AccessDenialReason) => void;
  handleGateError: (error: unknown, featureContext?: MembershipGateFeatureContext) => boolean;
  openFollowLimit: (limit: number) => void;
  runGated: <T>(action: () => Promise<T>) => Promise<T | undefined>;
  goToMembership: () => void;
};

const MembershipGateContext = createContext<MembershipGateContextValue | undefined>(undefined);

type MembershipGateProviderProps = PropsWithChildren<{
  onNavigateToMembership: () => void;
  onNavigateToMembershipRenew: () => void;
}>;

export function MembershipGateProvider({
  children,
  onNavigateToMembership,
  onNavigateToMembershipRenew,
}: MembershipGateProviderProps) {
  const { t } = useTranslation();
  const { onRequestLogin } = useAuthPrompt();
  const membership = useMembership();
  const [gate, setGate] = useState<GatePresentation>({
    featureContext: 'generic',
    reason: 'needs_account',
    visible: false,
  });
  const [feedLimitGate, setFeedLimitGate] = useState<{ limit: number; visible: boolean }>({
    limit: 0,
    visible: false,
  });
  const [followLimitGate, setFollowLimitGate] = useState<{ limit: number; visible: boolean }>({
    limit: 0,
    visible: false,
  });

  const openGate = useCallback((next: AccessDenialReason) => {
    setGate({ featureContext: 'generic', reason: next, visible: true });
  }, []);

  const closeGate = useCallback(() => {
    setGate((current) => ({ ...current, visible: false }));
  }, []);

  const closeFeedLimitGate = useCallback(() => {
    setFeedLimitGate((current) => ({ ...current, visible: false }));
  }, []);

  const closeFollowLimitGate = useCallback(() => {
    setFollowLimitGate((current) => ({ ...current, visible: false }));
  }, []);

  const openFollowLimit = useCallback((limit: number) => {
    setFollowLimitGate({ limit, visible: true });
  }, []);

  useEffect(() => subscribeFollowLimit(openFollowLimit), [openFollowLimit]);

  const handleGateError = useCallback(
    (error: unknown, featureContext: MembershipGateFeatureContext = 'generic'): boolean => {
      const followLimitRefusal = parseFollowLimitRefusal(error);
      if (followLimitRefusal !== null) {
        setFollowLimitGate({ limit: followLimitRefusal.limit, visible: true });
        return true;
      }

      const feedLimitRefusal = parseAddByRssFeedLimitRefusal(error);
      if (feedLimitRefusal !== null) {
        setFeedLimitGate({ limit: feedLimitRefusal.limit, visible: true });
        return true;
      }

      const denial = mapMembershipDenial(error);
      if (denial === null) {
        return false;
      }
      setGate({ featureContext, reason: denial.reason, visible: true });
      return true;
    },
    []
  );

  const onEmailSupport = useCallback(() => {
    closeFeedLimitGate();
    void Linking.openURL(`mailto:${getMobileConfig().contactEmail}`);
  }, [closeFeedLimitGate]);

  const runGated = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
      try {
        return await action();
      } catch (error) {
        if (handleGateError(error)) {
          return undefined;
        }
        throw error;
      }
    },
    [handleGateError]
  );

  const onConfirm = useCallback(() => {
    const destination = membershipGateConfirmDestination(gate.reason);
    closeGate();
    switch (destination) {
      case 'login':
        onRequestLogin();
        return;
      case 'membership':
        onNavigateToMembership();
        return;
      case 'renew':
        onNavigateToMembershipRenew();
        return;
    }
  }, [closeGate, gate.reason, onNavigateToMembership, onNavigateToMembershipRenew, onRequestLogin]);

  const value = useMemo<MembershipGateContextValue>(
    () => ({
      goToMembership: onNavigateToMembership,
      handleGateError,
      openFollowLimit,
      openGate,
      runGated,
    }),
    [handleGateError, onNavigateToMembership, openFollowLimit, openGate, runGated]
  );

  const messageKeys = membershipGateMessageKeys(gate.reason, gate.featureContext);
  const followLimitCopy = followLimitDialogCopy(followLimitGate.limit);
  const confirmLabel = t(membershipGateConfirmLabelKey(gate.reason, membership));
  const dialogBody = stripMailTags(
    gate.reason === 'needs_membership' && gate.featureContext === 'directory_add_by_rss'
      ? t(messageKeys.bodyKey, { contactEmail: getMobileConfig().contactEmail })
      : t(messageKeys.bodyKey)
  );

  return (
    <MembershipGateContext.Provider value={value}>
      {children}
      <ConfirmDialog
        body={dialogBody}
        cancelLabel={t('membership.gate.cancel')}
        cancelTestID="premium-gate-cancel"
        confirmLabel={confirmLabel}
        confirmTestID={membershipGateConfirmTestID(gate.reason)}
        confirmVariant={membershipGateConfirmVariant(gate.reason, membership)}
        onCancel={closeGate}
        onConfirm={onConfirm}
        testID="premium-gate-modal"
        title={t(messageKeys.titleKey)}
        visible={gate.visible}
      />
      <ConfirmDialog
        body={t('membership.add_by_rss_feed_limit_reached', {
          contactEmail: getMobileConfig().contactEmail,
          limit: feedLimitGate.limit,
        })}
        cancelLabel={t('misc.close')}
        cancelTestID="add-by-rss-feed-limit-close"
        confirmLabel={t('membership.gate.email_support')}
        confirmTestID="add-by-rss-feed-limit-email-support"
        onCancel={closeFeedLimitGate}
        onConfirm={onEmailSupport}
        testID="add-by-rss-feed-limit-modal"
        title={t('membership.gate.title_limit')}
        visible={feedLimitGate.visible}
      />
      <ConfirmDialog
        body={t(followLimitCopy.bodyKey, followLimitCopy.bodyValues)}
        cancelLabel={t('misc.close')}
        cancelTestID="follow-limit-close"
        onCancel={closeFollowLimitGate}
        testID="follow-limit-modal"
        title={t(followLimitCopy.titleKey)}
        visible={followLimitGate.visible}
      />
    </MembershipGateContext.Provider>
  );
}

export const useMembershipGate = (): MembershipGateContextValue => {
  const context = useContext(MembershipGateContext);

  if (context === undefined) {
    throw new Error('useMembershipGate must be used within MembershipGateProvider');
  }

  return context;
};
