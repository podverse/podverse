// reflect-metadata before any import that can load TypeORM entities
// eslint-disable-next-line simple-import-sort/imports
import 'reflect-metadata';

import { config } from '@api/config/index.js';
import { loggerService } from '@api/factories/loggerService.js';
import { initializePassport } from '@api/lib/auth/index.js';
import { asyncHandler } from '@api/middleware/asyncHandler.js';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import type { NextFunction, Request, Response } from 'express';
import express from 'express';

import { CategoryService } from '@podverse/orm';
import { getObservabilityHttpMiddleware } from '@podverse/observability';

import { initBillingContext } from './lib/billing/billingContext.js';
import { bootstrapApiExtensions } from './lib/extensions/bootstrapExtensions.js';
import { registerExtensionRoutes } from './lib/extensions/registerExtensionRoutes.js';
import { registerHealthRoutes } from './lib/health/registerHealthRoutes.js';
import { registerSwaggerDocs } from './lib/docs/registerSwaggerDocs.js';

// Route imports are deferred until after ORM initialization (see startApp).

// --- App instance
export const app = express();
const port = parseInt(config.api.port, 10);

// --- Trust proxy (production)
// TODO: is this safe? Needed? The express-rate-limiter wanted it for the error message below:
// ValidationError: The 'X-Forwarded-For' header is set but the Express 'trust proxy' setting is false (default).
// This could indicate a misconfiguration which would prevent express-rate-limit from accurately identifying users.
// See https://express-rate-limit.github.io/ERR_ERL_UNEXPECTED_X_FORWARDED_FOR/ for more information.
if (config.nodeEnv === 'production') {
  app.set('trust proxy', 1);
}

const baseUrl = `${config.api.prefix}${config.api.version}`;

// --- Global middleware
app.use(
  cors({
    origin: config.api.allowedCORSOrigins,
    credentials: true,
  })
);

// Processors sign the exact bytes they send, so webhook bodies must reach the handler unparsed.
// This must stay ahead of the text and JSON parsers below.
app.use(`${baseUrl}/billing/webhooks`, express.raw({ type: () => true, limit: '1mb' }));

app.use(
  bodyParser.text({
    type: ['text/x-opml', 'text/xml', 'application/xml', 'text/plain'],
    limit: '1mb',
  })
);
app.use(bodyParser.json({ limit: '1mb' }));
app.use(bodyParser.urlencoded({ extended: true }));

app.use(cookieParser());

app.use(initializePassport());

app.use(getObservabilityHttpMiddleware());

bootstrapApiExtensions(app);

export const startApp = async () => {
  try {
    // --- Unversioned GET /
    // Informal dev ping only (not for K8s probes — use versioned /health).
    app.get('/', (_req: Request, res: Response) => {
      res.status(200).json({ status: 'ok', message: 'API is online' });
    });

    // --- Versioned: health (before heavy route modules)
    registerHealthRoutes(app, baseUrl);
    registerSwaggerDocs(app, baseUrl);

    const categoryService = new CategoryService();
    await categoryService.setCategoryCache();

    initBillingContext({
      nodeEnv: config.nodeEnv,
      allowTestAdapter: config.billing.allowTestAdapter,
      sandboxAllowedAccountIds: config.billing.sandboxAllowedAccountIds,
      grantAllSandboxPurchases: config.billing.grantAllSandboxPurchases,
      processors: config.billing.processors,
    });

    // Import routes after ORM context is initialized
    const { accountPlaybackRouter } = await import('@api/routes/accountPlayback.js');
    const { accountRouter } = await import('@api/routes/account.js');
    const { recommendationsRouter } = await import('@api/routes/recommendations.js');
    const { authRouter } = await import('@api/routes/auth.js');
    const { billingRouter } = await import('@api/routes/billing.js');
    const { categoryRouter } = await import('@api/routes/category.js');
    const { channelRouter } = await import('@api/routes/channel.js');
    const { personRouter } = await import('@api/routes/person.js');
    const { clipRouter } = await import('@api/routes/clip.js');
    const { embedDemoRoutesRoot } = await import('@api/routes/embedDemo.js');
    const { externalServicesRouter } = await import('@api/routes/externalServices.js');
    const { itemRouter } = await import('@api/routes/item.js');
    const { itemSoundbiteRouter } = await import('./routes/itemSoundbite.js');
    const { liveItemRouter } = await import('./routes/liveItem.js');
    const { mediumRouter } = await import('@api/routes/medium.js');
    const { membershipClaimTokenRouter } = await import('@api/routes/membershipClaimToken.js');
    const { productRouter } = await import('@api/routes/product/index.js');
    const { metaboostRouter } = await import('@api/routes/metaboost.js');
    const { playlistRouter } = await import('@api/routes/playlist.js');
    const { podrollRouter } = await import('@api/routes/podroll.js');
    const { queueRouter } = await import('@api/routes/queue.js');
    const { statsRouter } = await import('@api/routes/stats.js');
    const { itemTranscriptRouter } = await import('./routes/itemTranscript.js');
    const { itemChapterRouter } = await import('./routes/itemChapter.js');
    const { mqRouter } = await import('./routes/mq.js');
    const { feedRouter } = await import('./routes/feed.js');
    const { identityRouter } = await import('./routes/identity.js');
    const { publisherFeedRouter } = await import('./routes/publisherFeed.js');
    const { remoteItemRouter } = await import('./routes/remoteItem.js');
    const { legacyRouter } = await import('./routes/legacy.js');
    const { accountSettingsRouter } = await import('./routes/accountSettings.js');
    const { legalRouter } = await import('./routes/legal.js');
    const { managedCopyRouter } = await import('./routes/managedCopy.js');
    const { profileContentRouter, myProfileContentRouter } =
      await import('./routes/profileContent.js');
    const { startAccountEventStreamHub } =
      await import('@api/lib/accountEventStream/accountEventStreamHub.js');
    startAccountEventStreamHub();

    const { PublicClientConfigController } = await import('@api/controllers/publicClientConfig.js');

    // --- Versioned: meta, config, then root
    app.get(`${baseUrl}/meta`, (_req: Request, res: Response) => {
      res.json({
        version: config.api.version,
        release: config.api.release,
        status: 'ok',
      });
    });

    app.get(`${baseUrl}/config`, asyncHandler(PublicClientConfigController.get));

    app.get(`${baseUrl}/`, (_req: Request, res: Response) => {
      res.status(200).json({ status: 'ok', message: 'API is online' });
    });

    // --- Feature routers
    app.use(accountPlaybackRouter);
    app.use(accountRouter);
    app.use(recommendationsRouter);
    app.use(accountSettingsRouter);
    app.use(authRouter);
    app.use(billingRouter);
    app.use(categoryRouter);
    app.use(channelRouter);
    app.use(personRouter);
    app.use(clipRouter);
    app.use(embedDemoRoutesRoot);
    app.use(externalServicesRouter);
    app.use(feedRouter);
    app.use(identityRouter);
    app.use(legalRouter);
    app.use(managedCopyRouter);
    app.use(itemRouter);
    app.use(itemChapterRouter);
    app.use(itemSoundbiteRouter);
    app.use(itemTranscriptRouter);
    app.use(liveItemRouter);
    app.use(mediumRouter);
    app.use(metaboostRouter);
    app.use(membershipClaimTokenRouter);
    app.use(productRouter);
    app.use(mqRouter);
    app.use(playlistRouter);
    app.use(podrollRouter);
    app.use(profileContentRouter);
    app.use(myProfileContentRouter);
    app.use(publisherFeedRouter);
    app.use(remoteItemRouter);
    app.use(legacyRouter);
    app.use(queueRouter);
    app.use(statsRouter);

    registerExtensionRoutes(app, baseUrl);

    // --- Error handler
    app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
      loggerService.logError('API Router Error', err);
      res.status(500).json({ message: err.message });
    });

    const listenHost =
      process.env.BIND_HOST?.trim() ||
      (process.env.ORG_SANDBOX_CONTAINER === '1' ? '0.0.0.0' : undefined);
    const onListening = () => {
      loggerService.info(`The server is running on port ${port}`);
    };
    const server = listenHost
      ? app.listen(port, listenHost, onListening)
      : app.listen(port, onListening);

    server.on('error', (err: Error & { code?: string }) => {
      if (err.code === 'EADDRINUSE') {
        loggerService.error(`API port ${port} is already in use. Exiting.`);
      } else {
        loggerService.error('HTTP server failed to start', err);
      }
      process.exit(1);
    });

    return server;
  } catch (error) {
    loggerService.logError('API Top Level Router Error', error);
    throw error;
  }
};
