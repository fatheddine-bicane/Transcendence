# syntax=docker/dockerfile:1

FROM node:26-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json turbo.json ./
COPY apps/web/package.json apps/web/
COPY apps/internal/package.json apps/internal/
COPY packages/api/package.json packages/api/
COPY packages/constants/package.json packages/constants/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/logger/package.json packages/logger/
COPY packages/prettier-config/package.json packages/prettier-config/
COPY packages/typescript-config/package.json packages/typescript-config/
COPY packages/ui/package.json packages/ui/
RUN npm ci

FROM node:26-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG APP_NAME=web
ARG API_URL=http://backend.nafs-apps.svc.cluster.local:3000
ENV API_URL=${API_URL}

RUN npx turbo run build --filter=${APP_NAME}

FROM node:26-bookworm-slim AS runner
WORKDIR /app

ARG APP_NAME=web
ARG API_URL=http://backend.nafs-apps.svc.cluster.local:3000
ENV NODE_ENV=production
ENV APP_NAME=${APP_NAME}
ENV API_URL=${API_URL}
ENV HOSTNAME=0.0.0.0

# Next.js standalone output: server.js is at .next/standalone/apps/<app>/server.js
COPY --from=builder /app/apps/${APP_NAME}/.next/standalone ./standalone
COPY --from=builder /app/apps/${APP_NAME}/.next/static ./standalone/apps/${APP_NAME}/.next/static
COPY --from=builder /app/apps/${APP_NAME}/public ./standalone/apps/${APP_NAME}/public

USER node
EXPOSE 3001
EXPOSE 3002
CMD ["sh", "-c", "exec node standalone/apps/${APP_NAME}/server.js"]
