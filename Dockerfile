# Multi-stage production Dockerfile for Fitness Hub
# Builds frontend assets and serves the unified API & PWA

FROM node:20-slim AS builder

WORKDIR /app

# Enable corepack for pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy dependency manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/rules/package.json ./packages/rules/
COPY packages/shared/package.json ./packages/shared/

# Install all dependencies (including devDependencies required for build)
RUN pnpm install --frozen-lockfile

# Copy source code and content
COPY apps ./apps
COPY packages ./packages
COPY content ./content
COPY db ./db
COPY scripts ./scripts

# Build frontend PWA (outputs to apps/web/dist)
RUN pnpm build

# Production Runner
FROM node:20-slim AS runner

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@latest --activate

ENV NODE_ENV=production
ENV PORT=3000

# Copy node_modules and built packages from builder
COPY --from=builder /app ./

# Default non-root user
USER node

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:${PORT}/healthz || exit 1

# Automatically apply migrations and idempotent clinical seed on startup before launching server
CMD ["sh", "-c", "node apps/api/src/db/migrate.js && node scripts/seed-all.js && node apps/api/src/server.js"]
