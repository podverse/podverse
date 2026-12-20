import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { APP_ROUTES } from '@podverse/helpers';

import { getMembership403ModalProps } from './modalForMembership403';

const richBody: ReactNode = 'rich-body';

const tMembership = Object.assign(
  (key: string, values?: Record<string, string | number>): string =>
    values === undefined ? key : `${key} ${JSON.stringify(values)}`,
  {
    rich: (): ReactNode => richBody,
  }
);

describe('getMembership403ModalProps', () => {
  it('turns an Add by RSS feed-limit 403 into an Email Support dialog', () => {
    const modal = getMembership403ModalProps({
      error: {
        response: {
          status: 403,
          data: {
            code: 'add_by_rss_feed_limit_reached',
            i18nKey: 'membership.add_by_rss_feed_limit_reached',
            limit: 100,
          },
        },
      },
      contactEmail: 'support@example.com',
      featureContext: 'generic',
      tMembership,
    });

    expect(modal?.title).toBe('gate.title_limit');
    expect(modal?.message).toBe(
      `add_by_rss_feed_limit_reached ${JSON.stringify({
        contactEmail: 'support@example.com',
        limit: 100,
      })}`
    );
    expect(modal?.actionLabel).toBe('gate.email_support');
    expect(modal?.actionHref).toBe('mailto:support@example.com');
  });

  it('turns a follow-limit 403 into a sentence with no action', () => {
    const modal = getMembership403ModalProps({
      error: {
        response: {
          status: 403,
          data: {
            code: 'follow_limit_reached',
            i18nKey: 'membership.follow_limit_reached',
            limit: 500,
          },
        },
      },
      contactEmail: 'support@example.com',
      featureContext: 'generic',
      tMembership,
    });

    expect(modal?.title).toBe('gate.title_limit');
    expect(modal?.message).toBe(`follow_limit_reached ${JSON.stringify({ limit: 500 })}`);
    expect(modal?.actionLabel).toBeNull();
    expect(modal?.actionHref).toBeNull();
  });

  it('returns null for a manual-refresh limit 403', () => {
    const modal = getMembership403ModalProps({
      error: {
        response: {
          status: 403,
          data: {
            code: 'manual_refresh_hourly_limit_reached',
            i18nKey: 'membership.manual_refresh_hourly_limit_reached',
            renewPath: '/membership/renew',
          },
        },
      },
      contactEmail: 'support@example.com',
      featureContext: 'manual_refresh',
      tMembership,
    });

    expect(modal).toBeNull();
  });

  it('turns an expired 403 into the extend dialog on the renew path', () => {
    const modal = getMembership403ModalProps({
      error: {
        response: {
          status: 403,
          data: {
            message: 'Server English that must not be shown',
            code: 'membership_expired',
            i18nKey: 'membership.membership_expired',
            renewPath: '/membership/renew',
          },
        },
      },
      contactEmail: 'support@example.com',
      featureContext: 'generic',
      tMembership,
    });

    expect(modal?.title).toBe('gate.settings_row_title');
    expect(modal?.message).toBe('membership_expired');
    expect(modal?.messageNode).toBeNull();
    expect(modal?.actionLabel).toBe('extend_my_membership');
    expect(modal?.actionLabel).not.toBe('buy_membership');
    expect(modal?.actionHref).toBe('/membership/renew');
  });

  it('uses the renew route when an expired 403 has an empty renewPath', () => {
    const modal = getMembership403ModalProps({
      error: {
        response: {
          status: 403,
          data: {
            code: 'membership_expired',
            i18nKey: 'membership.membership_expired',
            renewPath: '',
          },
        },
      },
      contactEmail: 'support@example.com',
      featureContext: 'generic',
      tMembership,
    });

    expect(modal?.actionHref).toBe(APP_ROUTES.MEMBERSHIP_RENEW);
    expect(modal?.actionLabel).not.toBeNull();
    expect(modal?.actionLabel).toBe('extend_my_membership');
  });

  it('turns a feature 403 into the upgrade dialog and ignores renewPath', () => {
    const modal = getMembership403ModalProps({
      error: {
        response: {
          status: 403,
          data: {
            code: 'feature_not_available_for_account_type',
            i18nKey: 'membership.feature_not_available_for_account_type',
            renewPath: '/membership/renew',
          },
        },
      },
      contactEmail: 'support@example.com',
      featureContext: 'generic',
      tMembership,
    });

    expect(modal?.title).toBe('premium_required');
    expect(modal?.message).toBe('feature_premium_only_explanation');
    expect(modal?.messageNode).toBeNull();
    expect(modal?.actionLabel).toBe('cta_upgrade_text');
    expect(modal?.actionHref).toBe('/membership');
  });

  it('keeps the directory Add by RSS mailto body and sends upgrade to the membership page', () => {
    const modal = getMembership403ModalProps({
      error: {
        response: {
          status: 403,
          data: {
            code: 'feature_not_available_for_account_type',
            i18nKey: 'membership.feature_not_available_for_account_type',
            renewPath: '/membership/renew',
          },
        },
      },
      contactEmail: 'support@example.com',
      featureContext: 'directory_add_by_rss',
      tMembership,
    });

    expect(modal?.title).toBe('premium_required');
    expect(modal?.message).toBeNull();
    expect(modal?.messageNode).toBe(richBody);
    expect(modal?.actionLabel).toBe('cta_upgrade_text');
    expect(modal?.actionHref).toBe('/membership');
  });
});
