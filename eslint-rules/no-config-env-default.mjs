/**
 * Reports process.env.NAME ?? and process.env.NAME || in config files.
 * LOG_DIR may be empty. Optional names stay allowlisted until the operator says they are required.
 * Keep this file aligned with the MetaBoost copy.
 */

const ALLOWED = new Set([
  'AUTH_SECOND_FACTOR_KEY',
  'CONTACT_EMAIL',
  'LOG_DIR',
  'MAILER_FROM',
  'MAILER_HOST',
  'MAILER_PASSWORD',
  'MAILER_PORT',
  'MAILER_USERNAME',
  'MANAGED_COPY_CONTENT_DIR',
  'MANAGEMENT_AUTH_SECOND_FACTOR_KEY',
  'STATS_TRACK_EVENT_RETENTION_DAYS',
  'TASTE_PROFILE_AGREEMENT_CONTENT_DIR',
  'TERMS_OF_SERVICE_CONTENT_DIR',
  'TERMS_OF_SERVICE_VERSION',
  'VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR',
]);

/**
 * @param {import('estree').Node | null | undefined} node
 * @returns {string | null}
 */
function envName(node) {
  if (!node || node.type !== 'MemberExpression' || node.computed) {
    return null;
  }
  const object = node.object;
  if (
    !object ||
    object.type !== 'MemberExpression' ||
    object.computed ||
    object.object?.type !== 'Identifier' ||
    object.object.name !== 'process' ||
    object.property?.type !== 'Identifier' ||
    object.property.name !== 'env' ||
    node.property?.type !== 'Identifier'
  ) {
    return null;
  }
  return node.property.name;
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Config files do not default process.env values',
    },
    schema: [],
    messages: {
      noDefault:
        'Do not default process.env.{{name}}. Startup validation supplies a required value. An optional name belongs in this rule allowlist.',
    },
  },
  create(context) {
    return {
      LogicalExpression(node) {
        if (node.operator !== '||' && node.operator !== '??') {
          return;
        }
        const name = envName(node.left);
        if (name === null || ALLOWED.has(name)) {
          return;
        }
        context.report({ node, messageId: 'noDefault', data: { name } });
      },
    };
  },
};
