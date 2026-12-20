import type { ReactNode } from 'react';

import { APP_ROUTES } from '@podverse/helpers';
import {
  accessDenialReasonFromGate,
  membershipDenialReason,
  parseAddByRssFeedLimitRefusal,
  parseFollowLimitRefusal,
  parseMembershipGateError,
} from '@podverse/helpers-requests';

import type { ModalMessage } from '../../contexts/Modals';

export type Membership403FeatureContext = 'directory_add_by_rss' | 'manual_refresh' | 'generic';

export type MembershipRequiredReason = 'membership_expired' | 'needs_membership';

type RichTagFn = (chunks: ReactNode) => ReactNode;

type MembershipTranslator = {
  (key: string, values?: Record<string, string | number>): string;
  rich: (key: string, values: Record<string, string | number | Date | RichTagFn>) => ReactNode;
};

/**
 * Props for the membership dialog. A lapsed Trial or Premium account shares one extend action.
 * A signed-in account that is not a member gets the upgrade action. The account tier does not
 * choose the button.
 */
export function membershipRequiredModalProps(params: {
  reason: MembershipRequiredReason;
  renewPath?: string | null;
  featureContext: Membership403FeatureContext;
  contactEmail: string;
  tMembership: MembershipTranslator;
}): ModalMessage {
  const { contactEmail, featureContext, reason, renewPath, tMembership } = params;

  if (reason === 'membership_expired') {
    const actionHref =
      typeof renewPath === 'string' && renewPath !== '' ? renewPath : APP_ROUTES.MEMBERSHIP_RENEW;
    return {
      title: tMembership('gate.settings_row_title'),
      message: tMembership('membership_expired'),
      messageNode: null,
      actionLabel: tMembership('extend_my_membership'),
      actionHref,
    };
  }

  const messageNode: ReactNode | null =
    featureContext === 'directory_add_by_rss'
      ? tMembership.rich('directory_add_by_rss_trial_blocked', {
          contactEmail,
          mail: (chunks) => <a href={`mailto:${contactEmail}`}>{chunks}</a>,
        })
      : null;
  const message: string | null =
    featureContext === 'directory_add_by_rss'
      ? null
      : tMembership('feature_premium_only_explanation');

  return {
    title: tMembership('premium_required'),
    message,
    messageNode,
    actionLabel: tMembership('cta_upgrade_text'),
    actionHref: APP_ROUTES.MEMBERSHIP,
  };
}

export function getMembership403ModalProps(params: {
  error: unknown;
  contactEmail: string;
  featureContext: Membership403FeatureContext;
  tMembership: MembershipTranslator;
}): ModalMessage | null {
  const followLimitRefusal = parseFollowLimitRefusal(params.error);
  if (followLimitRefusal !== null) {
    return {
      title: params.tMembership('gate.title_limit'),
      message: params.tMembership('follow_limit_reached', {
        limit: followLimitRefusal.limit,
      }),
      messageNode: null,
      actionLabel: null,
      actionHref: null,
    };
  }

  const feedLimitRefusal = parseAddByRssFeedLimitRefusal(params.error);
  if (feedLimitRefusal !== null) {
    return {
      title: params.tMembership('gate.title_limit'),
      message: params.tMembership('add_by_rss_feed_limit_reached', {
        contactEmail: params.contactEmail,
        limit: feedLimitRefusal.limit,
      }),
      messageNode: null,
      actionLabel: params.tMembership('gate.email_support'),
      actionHref: `mailto:${params.contactEmail}`,
    };
  }

  const payload = parseMembershipGateError(params.error);
  if (payload === null) {
    return null;
  }

  const { contactEmail, featureContext, tMembership } = params;

  // Branch on the shared denial vocabulary so a server 403 and a client-side tier check describe
  // themselves the same way. `needs_account` cannot arise here: a 403 means the request carried
  // credentials, and logged-out callers are stopped by their own login guard before the request.
  const reason = accessDenialReasonFromGate(membershipDenialReason(payload.i18nKey));

  if (reason === 'membership_expired' || reason === 'needs_membership') {
    return membershipRequiredModalProps({
      reason,
      renewPath: payload.renewPath,
      featureContext,
      contactEmail,
      tMembership,
    });
  }

  // The remaining `limit_reached` denials (manual refresh, and an Add by RSS refusal without
  // `limit`) have no modal here.
  return null;
}
