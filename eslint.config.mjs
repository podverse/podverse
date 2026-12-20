import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import { dirname } from 'path';
import tseslint from 'typescript-eslint';
import { fileURLToPath } from 'url';

import noWebNwcSecretLiteral, {
  NWC_BROWSER_SECRET_CLEANUP_FILE,
  NWC_PACKAGE_EXPORT_NAMES,
  WEBSITE_PAYS_WITH_WEBLN,
} from './eslint-rules/no-web-nwc-secret-literal.mjs';
import requireRelativeJsExtension from './eslint-rules/require-relative-js-extension.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.node,
        ...globals.es2022,
      },
      parserOptions: {
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
      curly: ['error', 'all'],
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'warn',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'separate-type-imports',
          disallowTypeAnnotations: false,
        },
      ],
    },
  },
  {
    files: [
      'tools/**/*.{ts,tsx,js,mjs,cjs}',
      'scripts/**/*.{ts,mjs,mts}',
      'packages/i18n-catalog/scripts/**/*.ts',
    ],
    rules: {
      'no-console': 'off',
    },
  },
  {
    plugins: {
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      'simple-import-sort/imports': [
        'error',
        {
          groups: [
            ['^node:'],
            ['^(?!@podverse/)[@a-zA-Z0-9]'],
            ['^@podverse/'],
            ['^\\.'],
            ['^.+\\.(css|scss|sass)$'],
          ],
        },
      ],
    },
  },
  {
    files: ['**/apps/management-web/src/app/layout.tsx'],
    rules: {
      'simple-import-sort/imports': 'off',
    },
  },
  {
    files: [
      'packages/**/*.{ts,tsx}',
      'apps/api/**/*.{ts,tsx}',
      'apps/management-api/**/*.{ts,tsx}',
      'apps/workers/**/*.{ts,tsx}',
      'apps/mcp/**/*.{ts,tsx}',
      'apps/web/sidecar/**/*.{ts,tsx}',
      'apps/management-web/sidecar/**/*.{ts,tsx}',
      'tools/**/*.{ts,tsx}',
      'scripts/**/*.{ts,mts}',
    ],
    plugins: {
      nodeNextRelativeImports: {
        rules: {
          'require-relative-js-extension': requireRelativeJsExtension,
        },
      },
    },
    rules: {
      'nodeNextRelativeImports/require-relative-js-extension': 'error',
    },
  },
  {
    files: ['packages/ui/**/*.{ts,tsx}', 'packages/integrations-web/**/*.{ts,tsx}'],
    rules: {
      'nodeNextRelativeImports/require-relative-js-extension': 'off',
    },
  },
  {
    files: [
      'apps/web/src/**/*.{ts,tsx}',
      'apps/management-web/src/**/*.{ts,tsx}',
      'apps/web/e2e/**/*.{ts,tsx}',
      'apps/management-web/e2e/**/*.{ts,tsx}',
    ],
    plugins: {
      nodeNextRelativeImports: {
        rules: {
          'require-relative-js-extension': requireRelativeJsExtension,
        },
      },
    },
    rules: {
      'nodeNextRelativeImports/require-relative-js-extension': 'off',
    },
  },
  {
    files: ['apps/mobile/**/*.{ts,tsx}'],
    languageOptions: {
      globals: {
        __DEV__: 'readonly',
        ErrorUtils: 'readonly',
        FormData: 'readonly',
        XMLHttpRequest: 'readonly',
        alert: 'readonly',
        cancelAnimationFrame: 'readonly',
        fetch: 'readonly',
        navigator: 'readonly',
        requestAnimationFrame: 'readonly',
      },
    },
    plugins: {
      nodeNextRelativeImports: {
        rules: {
          'require-relative-js-extension': requireRelativeJsExtension,
        },
      },
    },
    rules: {
      'nodeNextRelativeImports/require-relative-js-extension': 'off',
    },
  },
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/.next/**',
      '**/*.js',
      '**/*.d.ts',
      '**/.llm/plans/**',
      '**/*.md',
      '**/*.mdc',
      'tools/test-assets/assets/**',
    ],
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: [
      'apps/web/src/hooks/useMediaElementBridge.ts',
      'apps/web/src/hooks/mediaElementBridgeSurface.ts',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'AssignmentExpression > MemberExpression[object.type="MemberExpression"][object.object.name="mediaRef"][object.property.name="current"]',
          message:
            'Do not assign through mediaRef.current here; only useMediaElementBridge may mutate the mounted media element (see .cursor/skills/media-player-architecture/SKILL.md).',
        },
        {
          selector:
            'CallExpression[callee.type="MemberExpression"][callee.object.type="MemberExpression"][callee.object.object.name="mediaRef"][callee.object.property.name="current"][callee.property.name="load"]',
          message:
            'Do not call mediaRef.current.load() here; only useMediaElementBridge may call load().',
        },
        {
          selector:
            'CallExpression[callee.type="MemberExpression"][callee.object.type="MemberExpression"][callee.object.object.name="mediaRef"][callee.object.property.name="current"][callee.property.name="play"]',
          message:
            'Do not call mediaRef.current.play() here; only useMediaElementBridge may call play().',
        },
        {
          selector:
            'CallExpression[callee.type="MemberExpression"][callee.object.type="MemberExpression"][callee.object.object.name="mediaRef"][callee.object.property.name="current"][callee.property.name="pause"]',
          message:
            'Do not call mediaRef.current.pause() here; only useMediaElementBridge may call pause().',
        },
        {
          selector:
            'CallExpression[callee.type="MemberExpression"][callee.object.type="MemberExpression"][callee.object.object.name="mediaRef"][callee.object.property.name="current"][callee.property.name="removeAttribute"]',
          message:
            'Do not call mediaRef.current.removeAttribute() here; only useMediaElementBridge may do that.',
        },
      ],
    },
  },
  {
    files: ['apps/**/*.{ts,tsx,mts}', 'packages/**/*.{ts,tsx,mts}'],
    ignores: [
      'packages/orm/src/services/stats/listenerIdentity/**',
      'packages/orm/src/entities/stats/statsListener.ts',
      'packages/orm/src/db/entities.ts',
      '**/*.test.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@podverse/orm',
              importNames: ['StatsListener', 'StatsListenerService'],
              message:
                'Only packages/orm/src/services/stats/listenerIdentity/ may read the listener-id mapping (see .cursor/rules/popularity-listener-id-separation.mdc).',
            },
            {
              name: 'podverse-partytime',
              message:
                'Import podverse-partytime/core. The package root loads Node-only modules (dotenv, pino, node-fetch, fs) and does not bundle for mobile.',
            },
          ],
          patterns: [
            {
              group: ['**/statsListener', '**/statsListener.js'],
              message:
                'Only packages/orm/src/services/stats/listenerIdentity/ may read the listener-id mapping (see .cursor/rules/popularity-listener-id-separation.mdc).',
            },
            {
              group: ['podverse-partytime/dist/*'],
              message:
                'Import podverse-partytime/core; it exports the Phase types, including Phase4LiveStatus and Phase4PodcastLiveItem.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}', 'apps/management-web/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'video.js',
              message:
                'Livestreams play through MediaElement with hls.js; do not add video.js (see .cursor/skills/media-player-architecture/SKILL.md).',
            },
            {
              name: '@podverse/orm',
              importNames: ['StatsListener', 'StatsListenerService'],
              message:
                'Only packages/orm/src/services/stats/listenerIdentity/ may read the listener-id mapping (see .cursor/rules/popularity-listener-id-separation.mdc).',
            },
            {
              name: 'podverse-partytime',
              message:
                'Import podverse-partytime/core. The package root loads Node-only modules (dotenv, pino, node-fetch, fs) and does not bundle for mobile.',
            },
          ],
          patterns: [
            {
              group: ['video.js/*', '@videojs/*'],
              message:
                'Livestreams play through MediaElement with hls.js; do not add Video.js packages (see .cursor/skills/media-player-architecture/SKILL.md).',
            },
            {
              group: ['**/statsListener', '**/statsListener.js'],
              message:
                'Only packages/orm/src/services/stats/listenerIdentity/ may read the listener-id mapping (see .cursor/rules/popularity-listener-id-separation.mdc).',
            },
            {
              group: ['podverse-partytime/dist/*'],
              message:
                'Import podverse-partytime/core; it exports the Phase types, including Phase4LiveStatus and Phase4PodcastLiveItem.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx,mts,mjs,cjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'video.js',
              message:
                'Livestreams play through MediaElement with hls.js; do not add video.js (see .cursor/skills/media-player-architecture/SKILL.md).',
            },
            {
              name: '@podverse/orm',
              importNames: ['StatsListener', 'StatsListenerService'],
              message:
                'Only packages/orm/src/services/stats/listenerIdentity/ may read the listener-id mapping (see .cursor/rules/popularity-listener-id-separation.mdc).',
            },
            {
              name: 'podverse-partytime',
              message:
                'Import podverse-partytime/core. The package root loads Node-only modules (dotenv, pino, node-fetch, fs) and does not bundle for mobile.',
            },
            {
              name: '@getalby/sdk',
              message: WEBSITE_PAYS_WITH_WEBLN,
            },
            {
              name: 'nostr-tools',
              message: WEBSITE_PAYS_WITH_WEBLN,
            },
            {
              name: '@podverse/v4v-btc-ln',
              importNames: NWC_PACKAGE_EXPORT_NAMES,
              message: WEBSITE_PAYS_WITH_WEBLN,
            },
          ],
          patterns: [
            {
              group: ['video.js/*', '@videojs/*'],
              message:
                'Livestreams play through MediaElement with hls.js; do not add Video.js packages (see .cursor/skills/media-player-architecture/SKILL.md).',
            },
            {
              group: ['**/statsListener', '**/statsListener.js'],
              message:
                'Only packages/orm/src/services/stats/listenerIdentity/ may read the listener-id mapping (see .cursor/rules/popularity-listener-id-separation.mdc).',
            },
            {
              group: ['podverse-partytime/dist/*'],
              message:
                'Import podverse-partytime/core; it exports the Phase types, including Phase4LiveStatus and Phase4PodcastLiveItem.',
            },
            {
              group: ['@getalby/sdk/*', '@getalby/sdk/**', 'nostr-tools/*', 'nostr-tools/**'],
              message: WEBSITE_PAYS_WITH_WEBLN,
            },
            {
              group: ['@podverse/v4v-btc-ln/*', '@podverse/v4v-btc-ln/**'],
              importNames: NWC_PACKAGE_EXPORT_NAMES,
              message: WEBSITE_PAYS_WITH_WEBLN,
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx,mts,mjs,cjs}'],
    ignores: [NWC_BROWSER_SECRET_CLEANUP_FILE],
    plugins: {
      webNwcSecret: {
        rules: {
          'no-secret-literal': noWebNwcSecretLiteral,
        },
      },
    },
    rules: {
      'webNwcSecret/no-secret-literal': 'error',
    },
  },
  // Type assertions: Podverse API controllers and entry.
  // A source scan on Dec 12, 2026 found about 106 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/api/src/controllers/**/*.{ts,tsx}',
  //     'apps/api/src/index.ts',
  //     'apps/api/src/app.ts',
  //     'apps/api/src/config/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse API lib.
  // A source scan on Dec 12, 2026 found about 40 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/api/src/lib/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse API tests.
  // A source scan on Dec 12, 2026 found about 61 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/api/src/test/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse management API.
  // A source scan on Dec 12, 2026 found about 107 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/management-api/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse web lib.
  // A source scan on Dec 12, 2026 found about 86 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/web/src/lib/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse web components.
  // A source scan on Dec 12, 2026 found about 71 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/web/src/components/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse web utils.
  // A source scan on Dec 12, 2026 found about 59 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/web/src/utils/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse web hooks.
  // A source scan on Dec 12, 2026 found about 56 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/web/src/hooks/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse web app, e2e, and config.
  // A source scan on Dec 12, 2026 found about 42 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/web/src/app/**/*.{ts,tsx}',
  //     'apps/web/src/test/**/*.{ts,tsx}',
  //     'apps/web/src/config/**/*.{ts,tsx}',
  //     'apps/web/e2e/**/*.{ts,tsx}',
  //     'apps/web/scripts/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse management web.
  // A source scan on Dec 12, 2026 found about 59 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/management-web/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse workers.
  // A source scan on Dec 12, 2026 found about 62 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/workers/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse mobile.
  // A source scan on Dec 12, 2026 found about 113 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/mobile/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse MCP.
  // A source scan on Dec 12, 2026 found about 16 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'apps/mcp/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse orm package.
  // A source scan on Dec 12, 2026 found about 72 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'packages/orm/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse mq package.
  // A source scan on Dec 12, 2026 found about 57 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'packages/mq/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse ui package.
  // A source scan on Dec 12, 2026 found about 35 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'packages/ui/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse parser packages.
  // A source scan on Dec 12, 2026 found about 37 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'packages/parser/**/*.{ts,tsx}',
  //     'packages/parser-mapping/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse helpers packages.
  // A source scan on Dec 12, 2026 found about 59 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'packages/helpers/**/*.{ts,tsx}',
  //     'packages/helpers-requests/**/*.{ts,tsx}',
  //     'packages/helpers-backend/**/*.{ts,tsx}',
  //     'packages/helpers-config/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Type assertions: Podverse remaining packages.
  // A source scan on Dec 12, 2026 found about 48 `as Type` hits here, including tests.
  // `as const` stays allowed. Uncomment this block in its own pull request.
  // {
  //   files: [
  //     'packages/playback-core/**/*.{ts,tsx}',
  //     'packages/management-api-requests/**/*.{ts,tsx}',
  //     'packages/billing/**/*.{ts,tsx}',
  //     'packages/directory-filter-engine/**/*.{ts,tsx}',
  //     'packages/directory-filter-index/**/*.{ts,tsx}',
  //     'packages/external-services-*/**/*.{ts,tsx}',
  //     'packages/helpers-browser/**/*.{ts,tsx}',
  //     'packages/helpers-validation/**/*.{ts,tsx}',
  //     'packages/http-request-core/**/*.{ts,tsx}',
  //     'packages/i18n-catalog/**/*.{ts,tsx}',
  //     'packages/integrations-web/**/*.{ts,tsx}',
  //     'packages/notifications/**/*.{ts,tsx}',
  //     'packages/extension-metrics-sdk/**/*.{ts,tsx}',
  //     'packages/observability/**/*.{ts,tsx}',
  //     'packages/runtime-config-sidecar/**/*.{ts,tsx}',
  //     'packages/v4v-*/**/*.{ts,tsx}',
  //     'packages/worker-commands/**/*.{ts,tsx}',
  //   ],
  //   rules: {
  //     '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  //   },
  // },

  // Named exports. eslint-rules/no-default-export.mjs is not registered.
  // Uncomment in its own pull request. Add this import beside the other local rules:
  // import noDefaultExport from './eslint-rules/no-default-export.mjs';
  // Do not put this on no-restricted-syntax. That key is already used for other checks,
  // and a later block would replace those selectors.
  // {
  //   files: ['**/*.{ts,tsx,mjs,cjs}'],
  //   ignores: [
  //     '**/{page,layout,template,default,error,loading,not-found,global-error,forbidden,unauthorized,robots,sitemap,manifest}.{ts,tsx}',
  //     '**/{icon,opengraph-image,twitter-image}.{ts,tsx,js}',
  //     '**/*.stories.{ts,tsx}',
  //     '**/.storybook/**',
  //     '**/*.config.{ts,tsx,js,mjs,cjs}',
  //     '**/middleware.ts',
  //     '**/i18n/request.ts',
  //     '**/global-setup.mjs',
  //     'eslint-rules/**',
  //   ],
  //   plugins: {
  //     localExports: {
  //       rules: {
  //         'no-default-export': noDefaultExport,
  //       },
  //     },
  //   },
  //   rules: {
  //     'localExports/no-default-export': 'error',
  //   },
  // },

  // Raw fetch(). Uncomment in its own pull request.
  // Ignored: the timeout helper, and apps/mcp (that app keeps native fetch).
  // {
  //   files: ['**/*.{ts,tsx,mjs,cjs}'],
  //   ignores: [
  //     'packages/helpers-backend/src/fetchWithTimeout.ts',
  //     'apps/mcp/**',
  //   ],
  //   rules: {
  //     'no-restricted-globals': [
  //       'error',
  //       {
  //         name: 'fetch',
  //         message:
  //           'Use the shared request helper. The ignored files are the helper itself or an allowed caller.',
  //       },
  //     ],
  //   },
  // },
  // Config env defaults. eslint-rules/no-config-env-default.mjs is not registered.
  // A source scan on Dec 12, 2026 found about 13 `??` defaults this rule would report.
  // LOG_DIR is already allowlisted. `!process.env.NAME ||` is a different pattern and stays out of this rule.
  // Uncomment in its own pull request.
  // Add: import noConfigEnvDefault from './eslint-rules/no-config-env-default.mjs';
  // {
  //   files: ['**/config/index.ts'],
  //   plugins: {
  //     configEnv: {
  //       rules: {
  //         'no-config-env-default': noConfigEnvDefault,
  //       },
  //     },
  //   },
  //   rules: {
  //     'configEnv/no-config-env-default': 'error',
  //   },
  // },

  eslintConfigPrettier,
  {
    rules: {
      semi: ['error', 'always'],
    },
  }
);
