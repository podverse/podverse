FROM node:26-slim AS base
WORKDIR /opt

# Stage 1: Install dependencies
FROM base AS deps
COPY package*.json tsconfig.base.json ./
COPY packages/ ./packages/
COPY apps/workers/package*.json ./apps/workers/

# Install all dependencies (devDependencies like @types/* needed for TypeScript compilation)
# --ignore-scripts skips the prepare script that tries to install git hooks
RUN npm ci --ignore-scripts

# Stage 2: Build the app
FROM deps AS builder

COPY packages/ ./packages/
COPY apps/workers/ ./apps/workers/
COPY scripts/ci/ ./scripts/ci/

# Build packages (prod = TypeScript only, no linting)
RUN npm run build:packages:prod

# Build workers (prod = TypeScript only, no linting)
RUN npm run build:prod -w apps/workers

# Stage 3: Production runner
FROM node:26-slim AS runner
WORKDIR /opt

# Copy only what's needed for runtime
COPY --from=builder /opt/package*.json ./
COPY --from=builder /opt/packages/helpers/package.json ./packages/helpers/
COPY --from=builder /opt/packages/helpers/dist/ ./packages/helpers/dist/
COPY --from=builder /opt/packages/extension-metrics-sdk/package.json ./packages/extension-metrics-sdk/
COPY --from=builder /opt/packages/extension-metrics-sdk/dist/ ./packages/extension-metrics-sdk/dist/
COPY --from=builder /opt/packages/helpers-validation/package.json ./packages/helpers-validation/
COPY --from=builder /opt/packages/helpers-validation/dist/ ./packages/helpers-validation/dist/
COPY --from=builder /opt/packages/helpers-requests/package.json ./packages/helpers-requests/
COPY --from=builder /opt/packages/helpers-requests/dist/ ./packages/helpers-requests/dist/
COPY --from=builder /opt/packages/http-request-core/package.json ./packages/http-request-core/
COPY --from=builder /opt/packages/http-request-core/dist/ ./packages/http-request-core/dist/
COPY --from=builder /opt/packages/helpers-backend/package.json ./packages/helpers-backend/
COPY --from=builder /opt/packages/helpers-backend/dist/ ./packages/helpers-backend/dist/
COPY --from=builder /opt/packages/directory-filter-engine/package.json ./packages/directory-filter-engine/
COPY --from=builder /opt/packages/directory-filter-engine/dist/ ./packages/directory-filter-engine/dist/
COPY --from=builder /opt/packages/directory-filter-index/package.json ./packages/directory-filter-index/
COPY --from=builder /opt/packages/directory-filter-index/dist/ ./packages/directory-filter-index/dist/
COPY --from=builder /opt/packages/helpers-config/package.json ./packages/helpers-config/
COPY --from=builder /opt/packages/helpers-config/dist/ ./packages/helpers-config/dist/
COPY --from=builder /opt/packages/external-services-firebase/package.json ./packages/external-services-firebase/
COPY --from=builder /opt/packages/external-services-firebase/dist/ ./packages/external-services-firebase/dist/
COPY --from=builder /opt/packages/external-services-paypal/package.json ./packages/external-services-paypal/
COPY --from=builder /opt/packages/external-services-paypal/dist/ ./packages/external-services-paypal/dist/
COPY --from=builder /opt/packages/external-services-strike/package.json ./packages/external-services-strike/
COPY --from=builder /opt/packages/external-services-strike/dist/ ./packages/external-services-strike/dist/
COPY --from=builder /opt/packages/external-services-apple-app-store/package.json ./packages/external-services-apple-app-store/
COPY --from=builder /opt/packages/external-services-apple-app-store/dist/ ./packages/external-services-apple-app-store/dist/
COPY --from=builder /opt/packages/external-services-google-play/package.json ./packages/external-services-google-play/
COPY --from=builder /opt/packages/external-services-google-play/dist/ ./packages/external-services-google-play/dist/
COPY --from=builder /opt/packages/external-services-podcast-index/package.json ./packages/external-services-podcast-index/
COPY --from=builder /opt/packages/external-services-podcast-index/dist/ ./packages/external-services-podcast-index/dist/
COPY --from=builder /opt/packages/external-services-object-storage/package.json ./packages/external-services-object-storage/
COPY --from=builder /opt/packages/external-services-object-storage/dist/ ./packages/external-services-object-storage/dist/
COPY --from=builder /opt/packages/observability/package.json ./packages/observability/
COPY --from=builder /opt/packages/observability/dist/ ./packages/observability/dist/
COPY --from=builder /opt/packages/orm/package.json ./packages/orm/
COPY --from=builder /opt/packages/orm/dist/ ./packages/orm/dist/
COPY --from=builder /opt/packages/notifications/package.json ./packages/notifications/
COPY --from=builder /opt/packages/notifications/dist/ ./packages/notifications/dist/
COPY --from=builder /opt/packages/billing/package.json ./packages/billing/
COPY --from=builder /opt/packages/billing/dist/ ./packages/billing/dist/
COPY --from=builder /opt/packages/v4v-helpers/package.json ./packages/v4v-helpers/
COPY --from=builder /opt/packages/v4v-helpers/dist/ ./packages/v4v-helpers/dist/
COPY --from=builder /opt/packages/v4v-metaboost/package.json ./packages/v4v-metaboost/
COPY --from=builder /opt/packages/v4v-metaboost/dist/ ./packages/v4v-metaboost/dist/
COPY --from=builder /opt/packages/parser-mapping/package.json ./packages/parser-mapping/
COPY --from=builder /opt/packages/parser-mapping/dist/ ./packages/parser-mapping/dist/
COPY --from=builder /opt/packages/parser/package.json ./packages/parser/
COPY --from=builder /opt/packages/parser/dist/ ./packages/parser/dist/
COPY --from=builder /opt/packages/mq/package.json ./packages/mq/
COPY --from=builder /opt/packages/mq/dist/ ./packages/mq/dist/
COPY --from=builder /opt/packages/worker-commands/package.json ./packages/worker-commands/
COPY --from=builder /opt/packages/worker-commands/dist/ ./packages/worker-commands/dist/
COPY --from=builder /opt/apps/workers/package.json ./apps/workers/
COPY --from=builder /opt/apps/workers/dist/ ./apps/workers/dist/
COPY tools/alpha-sim-users/profiles.json ./apps/workers/alpha-sim-profiles.json

# Install production dependencies only; then run sharp's install so its script
# fetches the correct native binary for this platform (e.g. linux-arm64).
# (npm rebuild sharp does not run the install script; npm install sharp does.)
RUN npm ci --omit=dev --ignore-scripts && npm install --include=optional sharp

# Env is provided at runtime via env_file / K8s; skip .env loading so dotenvx is not needed
ENV NODE_ENV=production

USER node
