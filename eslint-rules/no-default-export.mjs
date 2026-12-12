/**
 * Reports a default export. eslint.config.mjs registers this for ordinary modules
 * and leaves framework files out. The registration block is commented.
 * Keep this file aligned with the MetaBoost copy.
 */

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Ordinary modules use a named export',
    },
    schema: [],
    messages: {
      named:
        'Use a named export. Next.js pages, Storybook, and config files are excluded in eslint.config.mjs.',
    },
  },
  create(context) {
    return {
      ExportDefaultDeclaration(node) {
        context.report({ node, messageId: 'named' });
      },
    };
  },
};
