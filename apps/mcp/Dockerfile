# Context is the monorepo root.
FROM node:26-slim AS base
WORKDIR /opt

FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/mcp/package.json ./apps/mcp/
RUN npm ci --ignore-scripts

FROM deps AS builder
COPY apps/mcp/ ./apps/mcp/
RUN npm run build -w @podverse/mcp

FROM node:26-slim AS runner
WORKDIR /opt
COPY --from=builder /opt/package.json /opt/package-lock.json ./
COPY --from=builder /opt/apps/mcp/package.json ./apps/mcp/
COPY --from=builder /opt/apps/mcp/dist ./apps/mcp/dist
RUN npm ci --omit=dev --ignore-scripts

USER node
WORKDIR /opt/apps/mcp
EXPOSE 3000
CMD ["node", "dist/index.js"]
