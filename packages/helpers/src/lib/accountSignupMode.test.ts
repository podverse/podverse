import { describe, expect, it } from 'vitest';

import {
  ACCOUNT_SIGNUP_MODE_ADMIN_ONLY_EMAIL,
  ACCOUNT_SIGNUP_MODE_USER_SIGNUP_EMAIL,
  getAccountSignupModeCapabilities,
} from './accountSignupMode.js';

describe('getAccountSignupModeCapabilities', () => {
  it('keeps email signup closed for admin-only email mode', () => {
    expect(getAccountSignupModeCapabilities(ACCOUNT_SIGNUP_MODE_ADMIN_ONLY_EMAIL)).toEqual({
      canPublicSignup: false,
      canUseEmailVerificationFlows: true,
      canIssueAdminInviteLink: true,
      requiresEmailAtInviteCompletion: false,
    });
  });

  it('opens public signup for user signup email mode', () => {
    expect(
      getAccountSignupModeCapabilities(ACCOUNT_SIGNUP_MODE_USER_SIGNUP_EMAIL).canPublicSignup
    ).toBe(true);
  });

  it('uses the open fallthrough when the mode is unset', () => {
    expect(getAccountSignupModeCapabilities(undefined).canPublicSignup).toBe(true);
  });
});
