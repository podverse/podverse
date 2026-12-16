import type { AccountSignupMode } from '../../lib/accountSignupMode.js';
import type { ResolvedProductMembership } from '../../lib/productMembershipDefaultsFromEnv.js';
import type { SecondFactorMode } from '../../lib/secondFactor.js';

export type PublicClientConfigMembership = ResolvedProductMembership & {
  freeTrialDays: number;
  annuallySavingsPercent: number;
  monthlyEquivalentAnnually: number;
};

export type PublicClientConfigPlaylistLimits = {
  maxPerPlaylist: number;
  nameMaxLength: number;
};

export type PublicClientConfigInstance = {
  brandName: string;
  legalName: string;
  contactEmail: string;
  signupMode: AccountSignupMode;
  secondFactorMode: SecondFactorMode;
  termsVersion: string;
  tasteProfileAgreementVersion: string;
  valueForValueAgreementVersion: string;
  statsRetentionDays: number;
};

export type PublicClientConfigDirectoryFilter = 'column' | 'off' | 'engine';

export type PublicClientConfig = {
  membership: PublicClientConfigMembership;
  playlistLimits: PublicClientConfigPlaylistLimits;
  instance: PublicClientConfigInstance;
  /** Absent on older servers means the column match. */
  directoryFilter?: PublicClientConfigDirectoryFilter;
};

export function readPublicClientDirectoryFilter(value: unknown): PublicClientConfigDirectoryFilter {
  if (value === 'off' || value === 'engine' || value === 'column') {
    return value;
  }
  return 'column';
}

export const PUBLIC_CLIENT_CONFIG_TIMEOUT_MS = 2000;
