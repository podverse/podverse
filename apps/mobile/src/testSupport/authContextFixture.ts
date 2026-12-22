import type { MobileAuthRequestContext } from '../data/repositories/types';

export const fixtureAuthContext = (): MobileAuthRequestContext => ({
  accessToken: null,
  clearSession: async () => undefined,
  refreshToken: null,
  setTokens: async () => undefined,
});
