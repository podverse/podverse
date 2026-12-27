import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { WorkerCommandStatus } from '@podverse/extension-metrics-sdk';

const loadEnv = async () => {
  if (process.env.NODE_ENV !== 'production') {
    const dotenvx = await import('@dotenvx/dotenvx');
    // Resolve relative to this file so `node apps/workers/dist/index.js` from the monorepo root
    // still loads `apps/workers/.env` (not cwd-based `.env`).
    const distDir = dirname(fileURLToPath(import.meta.url));
    const workersEnv = join(distDir, '..', '.env');
    const monorepoRootEnv = join(distDir, '..', '..', '..', '.env');
    const envFilePath = existsSync(workersEnv)
      ? workersEnv
      : existsSync(monorepoRootEnv)
        ? monorepoRootEnv
        : workersEnv;
    dotenvx.config({ path: envFilePath });
  }
};

const run = async () => {
  await loadEnv();

  // Command-first bootstrap: resolve command from argv before validation or config
  const argv = process.argv.slice(2);
  const commandName = argv[0] ?? '';
  const { initWorkerExtensions, registerWorkerExtensionsShutdown } =
    await import('./lib/extensions/initWorkerExtensions.js');

  const { KNOWN_COMMANDS } = await import('@workers/commands/commandNames.js');
  if (!commandName || !KNOWN_COMMANDS.some((name) => name === commandName)) {
    console.error('FATAL: Missing or unknown command. Usage: node index.js <command> [args]');
    process.exit(1);
  }

  // Validate environment variables for this command BEFORE importing config
  const { validateStartupRequirements } = await import('./lib/startup/validation.js');
  const {
    assertStartupConfig,
    EXIT_CODE_CONFIG_INVALID,
    exitOnStartupConfigInvalid,
    StartupConfigInvalidError,
  } = await import('./lib/startup/exitCodes.js');
  exitOnStartupConfigInvalid(() => validateStartupRequirements(commandName));

  const { getObservabilityConfig } = await import('./config/index.js');
  const { initObservability, withWorkerSpan } = await import('@podverse/observability');
  initObservability(getObservabilityConfig());

  const { getDirectoryFilterEngine, initDirectoryFilterEngine, readDirectoryFilterEngineConfig } =
    await import('@podverse/directory-filter-engine');
  initDirectoryFilterEngine(readDirectoryFilterEngineConfig(process.env));

  const { registerDirectoryFilterIndexBridge } = await import('@podverse/directory-filter-index');
  registerDirectoryFilterIndexBridge(getDirectoryFilterEngine());

  initWorkerExtensions(commandName);
  registerWorkerExtensionsShutdown(commandName);

  const {
    getCategoriesForCommand,
    usesKeyvaldbCache,
    writesAccountNotifications,
    CATEGORY_ORM,
    CATEGORY_MQ,
    CATEGORY_PARSER,
    CATEGORY_PODCAST_INDEX,
    CATEGORY_WEB_NOTIFICATIONS,
    CATEGORY_KEYVALDB,
    CATEGORY_IMAGE_SHRINK,
    CATEGORY_BILLING,
  } = await import('./lib/startup/categoriesForCommand.js');

  /**
   * Unlike other apps and packages, config and heavy modules are loaded via dynamic import after
   * validation. Static imports are hoisted and run at module load time—before we know the
   * command or run validation. If we imported config/orm/parser/etc here, they would read env and
   * build config before validateStartupRequirements() runs, breaking per-command validation and
   * lazy loading.
   */
  /* eslint-disable @typescript-eslint/no-non-null-assertion -- load after validation; env vars validated at startup */
  const {
    validateORMConfig,
    validateExternalServicesConfig,
    validateParserConfig,
    assertConfigValid,
  } = await import('@podverse/helpers-config');
  const { createORMContext, DEFAULT_SPAM_FEED_ITEM_THRESHOLDS, warnIfNoAccountEventPublisher } =
    await import('@podverse/orm');
  const { createFirebaseContext } = await import('@podverse/external-services-firebase');
  const { createPodcastIndexServiceForDirectory, PodcastIndexService } =
    await import('@podverse/external-services-podcast-index');
  const { createNotificationsContext } = await import('@podverse/notifications');
  const { createParserContext } = await import('@podverse/parser');
  const { LoggerService } = await import('@podverse/helpers-backend');
  const { ObjectStorageService } = await import('@podverse/external-services-object-storage');
  const { commands } = await import('@workers/commands/index.js');
  const { parseArgs } = await import('@workers/commands/parseArgs.js');
  const {
    getBaseConfig,
    getCatalogConfig,
    getMQConfig,
    getPodcastIndexConfig,
    getExternalServicesConfig,
    getNotificationsConfig,
    getKeyvaldbConfig,
    getBucketRuntimeConfig,
    isImageShrinkEnabled,
  } = await import('./config/index.js');
  const { setLoggerService, getLoggerService } = await import('./factories/loggerService.js');
  const { setLogger } = await import('./factories/logger.js');
  const { setTimerManager } = await import('./factories/timerManager.js');
  const { setActiveMQArtemisService } = await import('./factories/activeMQArtemisService.js');
  const { setImageStorageService } = await import('./factories/imageStorageService.js');
  const { initKeyvaldb, testKeyvaldbConnection, waitForKeyvaldbConnection } =
    await import('./lib/keyvaldb/keyvaldb.js');
  const { ActiveMQArtemisService } = await import('@podverse/mq');
  const { setPodcastIndexService } = await import('./factories/podcastIndexService.js');
  const { recordWorkerCommand } = await import('@podverse/extension-metrics-sdk');
  const { shouldInitWorkerExtensions } = await import('./lib/extensions/initWorkerExtensions.js');
  const { finalizeOneShotWorkerProcess } = await import('./lib/oneShotProcessExit.js');

  const args = parseArgs();
  const positional = args._;
  const argsCommandName = Array.isArray(positional) ? positional[0] : positional;

  if (!argsCommandName) {
    process.exit(1);
  }

  const command = commands[argsCommandName];
  const categories = getCategoriesForCommand(commandName);

  const runApp = async () => {
    let exitCode = 0;

    try {
      // Base config and logger: every command needs these (validated as Base category)
      const baseConfig = getBaseConfig();
      setLoggerService(
        new LoggerService({ logLevel: baseConfig.log.level, logDir: baseConfig.log.dir })
      );
      setLogger(baseConfig);
      setTimerManager(baseConfig);

      let ormContext: ReturnType<typeof createORMContext> | null = null;

      if (categories.has(CATEGORY_ORM)) {
        const ormConfig = {
          nodeEnv: process.env.NODE_ENV ?? 'development',
          database: {
            host: process.env.DB_HOST!,
            port: parseInt(process.env.DB_PORT!, 10),
            read_username: process.env.DB_APP_READ_USER!,
            read_password: process.env.DB_APP_READ_PASSWORD!,
            read_write_username: process.env.DB_APP_READ_WRITE_USER!,
            read_write_password: process.env.DB_APP_READ_WRITE_PASSWORD!,
            database: process.env.DB_APP_NAME!,
            ssl_connection: process.env.DB_SSL_CONNECTION === 'true',
          },
          log: {
            level: baseConfig.log.level,
            dir: baseConfig.log.dir,
            timer: baseConfig.log.timer,
          },
          defaults: {
            account: {
              settings: {
                locale: process.env.DEFAULT_ACCOUNT_SETTINGS_LOCALE,
              },
            },
          },
          addByRssCredentialsEncryptionKey:
            process.env.ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY ?? undefined,
          addByRssCredentialsEncryptionKeyOld:
            process.env.ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY_OLD ?? undefined,
        };
        assertStartupConfig(() => assertConfigValid(validateORMConfig(ormConfig), 'podverse-orm'));
        ormContext = createORMContext(ormConfig);
      }

      let firebaseContext: ReturnType<typeof createFirebaseContext> | undefined;
      let notificationsContext: ReturnType<typeof createNotificationsContext> | undefined;

      if (categories.has(CATEGORY_WEB_NOTIFICATIONS)) {
        const externalServicesConfig = getExternalServicesConfig();
        const notificationsConfig = getNotificationsConfig();
        assertStartupConfig(() =>
          assertConfigValid(
            validateExternalServicesConfig(externalServicesConfig),
            'podverse-external-services'
          )
        );
        firebaseContext = createFirebaseContext(externalServicesConfig);
        notificationsContext = createNotificationsContext(notificationsConfig);
        const { setNotificationSendContexts } =
          await import('./lib/notifications/notificationSendContexts.js');
        setNotificationSendContexts({
          firebase: firebaseContext,
          notifications: notificationsContext,
        });
      }

      if (categories.has(CATEGORY_PODCAST_INDEX)) {
        const podcastIndexConfig = getPodcastIndexConfig();
        const clientOptions = {
          userAgent: baseConfig.userAgent,
          authKey: podcastIndexConfig.authKey,
          secretKey: podcastIndexConfig.secretKey,
          loggerService: getLoggerService(),
          ...(podcastIndexConfig.rateLimitDelay !== undefined && {
            rateLimitDelay: podcastIndexConfig.rateLimitDelay,
          }),
          ...(podcastIndexConfig.maxRetries !== undefined && {
            maxRetries: podcastIndexConfig.maxRetries,
          }),
          ...(podcastIndexConfig.retryBaseDelayMs !== undefined && {
            retryBaseDelayMs: podcastIndexConfig.retryBaseDelayMs,
          }),
        };
        const directory = new PodcastIndexService({
          ...clientOptions,
          baseUrl: podcastIndexConfig.baseUrl,
        });
        const publicBaseUrl = podcastIndexConfig.publicBaseUrl;
        const publicDirectory =
          publicBaseUrl !== undefined && publicBaseUrl !== podcastIndexConfig.baseUrl
            ? new PodcastIndexService({
                ...clientOptions,
                baseUrl: publicBaseUrl,
              })
            : null;
        setPodcastIndexService(
          createPodcastIndexServiceForDirectory({
            directory,
            publicDirectory,
            searchUsesPublicDirectory: false,
          })
        );
      }

      if (categories.has(CATEGORY_MQ)) {
        const mqConfig = getMQConfig();
        setActiveMQArtemisService(new ActiveMQArtemisService(mqConfig, getLoggerService()));
      }

      if (categories.has(CATEGORY_IMAGE_SHRINK)) {
        if (isImageShrinkEnabled()) {
          const bucketRuntime = getBucketRuntimeConfig();
          setImageStorageService(
            new ObjectStorageService({
              accessKey: bucketRuntime.accessKey,
              secretKey: bucketRuntime.secretKey,
              region: bucketRuntime.region,
              provider: bucketRuntime.provider,
              endpoint: bucketRuntime.endpoint,
              forcePathStyle: bucketRuntime.forcePathStyle,
              uploadPublicAcl: bucketRuntime.uploadPublicAcl,
            })
          );
        }
      }

      if (categories.has(CATEGORY_BILLING)) {
        const { readBillingProcessorEnv } = await import('@podverse/helpers-config');
        const { initBillingContext } = await import('./lib/billing/billingContext.js');
        initBillingContext({
          nodeEnv: process.env.NODE_ENV ?? 'development',
          allowTestAdapter: process.env.BILLING_ALLOW_TEST_ADAPTER === 'true',
          sandboxAllowedAccountIds: process.env.BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS,
          grantAllSandboxPurchases: process.env.BILLING_SANDBOX_GRANT_ALL === 'true',
          processors: readBillingProcessorEnv(process.env),
        });
      }

      if (categories.has(CATEGORY_KEYVALDB) && usesKeyvaldbCache(commandName)) {
        const { Redis } = await import('ioredis');
        const keyvaldbConfig = getKeyvaldbConfig();
        const client = new Redis({
          host: keyvaldbConfig.host,
          port: keyvaldbConfig.port,
          password: keyvaldbConfig.password,
          db: keyvaldbConfig.db ?? 0,
          retryStrategy: (times: number) => {
            if (times > 3) {
              return null;
            }
            return Math.min(times * 200, 3000);
          },
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
        });
        initKeyvaldb(client, keyvaldbConfig);
        const keyvaldbReady = await waitForKeyvaldbConnection();
        if (!keyvaldbReady) {
          console.error('KeyValDB connection did not become ready before ping', {
            host: keyvaldbConfig.host,
            port: keyvaldbConfig.port,
          });
          throw new Error('FATAL: KeyValDB connection not ready');
        }
        const keyvaldbOk = await testKeyvaldbConnection();
        if (!keyvaldbOk) {
          console.error('KeyValDB connection test failed', {
            host: keyvaldbConfig.host,
            port: keyvaldbConfig.port,
          });
          throw new Error('FATAL: KeyValDB connection test failed');
        }
      }

      if (categories.has(CATEGORY_PARSER)) {
        const { buildWorkersParserConfig } =
          await import('./lib/parser/buildWorkersParserConfig.js');
        const podcastIndexConfig = categories.has(CATEGORY_PODCAST_INDEX)
          ? getPodcastIndexConfig()
          : undefined;
        const parserConfig = buildWorkersParserConfig({
          baseConfig,
          podcastIndexConfig,
          spamThresholdDefaults: DEFAULT_SPAM_FEED_ITEM_THRESHOLDS,
        });
        assertStartupConfig(() =>
          assertConfigValid(validateParserConfig(parserConfig), 'podverse-parser')
        );
        createParserContext({
          config: parserConfig,
          notificationsContext,
          firebaseContext,
          getCatalogAdmissionPolicy: getCatalogConfig,
        });
      }

      if (ormContext) {
        getLoggerService().info('Connecting to the databases');
        await ormContext.dataSourceRead.initialize();
        await ormContext.dataSourceReadWrite.initialize();
        getLoggerService().info('Connected to the databases');
      }

      if (writesAccountNotifications(commandName)) {
        const { startAccountEventPublisher, waitForAccountEventPublisherReady } =
          await import('./lib/accountEvents/accountEventPublisher.js');
        const keyvaldbConfig = getKeyvaldbConfig();
        startAccountEventPublisher({
          host: keyvaldbConfig.host,
          port: keyvaldbConfig.port,
          password: keyvaldbConfig.password,
          db: keyvaldbConfig.db ?? 0,
        });
        // A publish before the connection is ready is dropped. One-shot commands can write in
        // their first seconds, so wait briefly and keep going when Redis is down.
        const publisherReady = await waitForAccountEventPublisherReady(5_000);
        if (!publisherReady) {
          getLoggerService().warn(
            'Live notification events from this run may be dropped until Redis is reachable',
            { commandName }
          );
        }
        warnIfNoAccountEventPublisher(`workers ${commandName}`);
      }

      if (command) {
        const recordCommandMetrics = shouldInitWorkerExtensions(commandName);
        const commandStartMs = performance.now();
        let commandStatus: WorkerCommandStatus = 'success';
        try {
          await withWorkerSpan(`worker ${commandName}`, async () => {
            await command(args);
          });
        } catch (commandError) {
          commandStatus = 'error';
          throw commandError;
        } finally {
          if (recordCommandMetrics) {
            recordWorkerCommand(commandName, commandStatus, performance.now() - commandStartMs);
          }
        }
      } else {
        getLoggerService().logError(`runApp: Command "${commandName}" not found.`);
        exitCode = 1;
      }
    } catch (error) {
      exitCode = error instanceof StartupConfigInvalidError ? EXIT_CODE_CONFIG_INVALID : 1;
      if (error instanceof Error && error.message.includes('FATAL:')) {
        console.error(error.message);
      } else {
        // Logger may not be initialized if error occurred during early bootstrap
        try {
          getLoggerService().logError('Error running app:', error);
        } catch {
          console.error('Error running app:', error);
        }
      }
    } finally {
      // Long-running Deployment commands exit too, so a pod with bad config reports 78.
      if (exitCode === EXIT_CODE_CONFIG_INVALID) {
        process.exit(exitCode);
      }
      finalizeOneShotWorkerProcess(commandName, exitCode);
    }
  };

  await runApp();
};

void run();
