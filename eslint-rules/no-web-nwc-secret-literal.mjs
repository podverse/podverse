/**
 * Website code pays with WebLN. A wallet connection string does not belong in that code.
 * eslint.config.mjs leaves the stored-key cleanup file out of this rule.
 */

/** Shown when website code imports a wallet client or names a wallet secret. */
export const WEBSITE_PAYS_WITH_WEBLN = 'The website pays only with WebLN.';

/** Stored-key cleanup. It may name the keys it deletes and must not read them. */
export const NWC_BROWSER_SECRET_CLEANUP_FILE =
  'apps/web/src/utils/value/clearStoredNwcBrowserSecrets.ts';

/**
 * Names `packages/v4v-btc-ln/src/index.ts` re-exports from its nwc modules.
 * The package lint test fails when that set changes.
 */
export const NWC_PACKAGE_EXPORT_NAMES = [
  'NWC_CONNECTION_STRING_MAX_LENGTH',
  'NWC_DEFAULT_RELAY_URL',
  'NwcConnectionFields',
  'NwcParseResult',
  'parseNwcConnectionString',
  'redactNwcSecretText',
  'parseNwcRelayOverride',
  'NwcEncryptionName',
  'preferredNwcEncryption',
  'NWC_APPROVAL_TIMEOUT_MS',
  'NWC_APPROVAL_CLOCK_SKEW_MS',
  'NWC_APPROVAL_FUTURE_LIMIT_MS',
  'NWC_APPROVAL_CONFLICT_WINDOW_MS',
  'NwcConnectBudget',
  'NwcConnectFailure',
  'nwcConnectBudget',
  'NwcStoredConnection',
  'NWC_WALLET_OWNER_MISMATCH_TRACE',
  'NwcSignInRequiredResult',
  'NWC_SIGN_IN_REQUIRED_RESULT',
  'NwcConnectResult',
  'NwcPendingRecord',
  'NwcDisplayRecord',
  'NwcConnectionReadResult',
  'NwcControllerStore',
  'NwcNostrEvent',
  'NwcClock',
  'NwcInfoEventSubscriber',
  'NwcWalletInfo',
  'NwcWalletClient',
  'NwcWalletClientFactory',
  'NwcControllerDeps',
  'NwcController',
  'nwcReconnectReason',
  'createNwcController',
  'NwcPayClient',
  'NwcPaymentConnection',
  'NwcPayClientFactory',
  'createNwcPaymentProvider',
];

const FORBIDDEN_FRAGMENTS = ['podverse.nwc.', 'nostr+walletconnect', 'nostr+walletauth'];

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function containsForbiddenFragment(value) {
  return (
    typeof value === 'string' && FORBIDDEN_FRAGMENTS.some((fragment) => value.includes(fragment))
  );
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Website code does not contain a Nostr Wallet Connect secret string',
    },
    schema: [],
    messages: {
      secret: WEBSITE_PAYS_WITH_WEBLN,
    },
  },
  create(context) {
    /**
     * @param {import('estree').Node} node
     * @param {unknown} value
     */
    function reportFragment(node, value) {
      if (!containsForbiddenFragment(value)) {
        return;
      }
      context.report({ node, messageId: 'secret' });
    }

    return {
      Literal(node) {
        reportFragment(node, node.value);
      },
      TemplateElement(node) {
        const cooked = node.value.cooked;
        reportFragment(node, typeof cooked === 'string' ? cooked : node.value.raw);
      },
    };
  },
};
