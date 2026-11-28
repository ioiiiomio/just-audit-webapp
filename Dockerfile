# syntax=docker/dockerfile:1

# ---- deps ----
FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN npm install -g pnpm@10
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# ---- builder ----
FROM node:22-bookworm-slim AS builder
WORKDIR /app
RUN npm install -g pnpm@10
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1

# payload.config.ts only registers the S3 storage plugin when this is "true",
# and `payload generate:importmap` bakes the resulting component list into
# src/app/(payload)/admin/importMap.js. Build without it and the admin panel
# fails at runtime with "S3ClientUploadHandler not found in importMap".
# Not a secret, so a plain build-arg is fine.
ARG USE_R2_STORAGE
ENV USE_R2_STORAGE=${USE_R2_STORAGE}
# `next build` prerenders /sitemap.xml and the content pages through Payload's
# local API, so the build needs a reachable, populated database — not just the
# secret. scripts/deploy.sh builds with --network=host against the Postgres
# container published on 127.0.0.1. Passed as BuildKit secrets so neither value
# lands in the image history.
RUN --mount=type=secret,id=payload_secret \
    --mount=type=secret,id=database_uri \
    PAYLOAD_SECRET="$(cat /run/secrets/payload_secret)" \
    DATABASE_URI="$(cat /run/secrets/database_uri)" \
    pnpm build

# ---- runner ----
FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Created here so the named volume mounted at this path inherits the right
# owner — otherwise it lands root-owned and ISR writes fail with EACCES.
RUN mkdir -p .next/cache && chown -R nextjs:nodejs .next

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "server.js"]
