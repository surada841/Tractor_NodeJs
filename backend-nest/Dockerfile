# Build stage (Node.js 22 LTS + Prisma + NestJS)
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build \
    && cp -r node_modules/.prisma /tmp/.prisma \
    && npm prune --omit=dev \
    && mv /tmp/.prisma node_modules/.prisma

# Runtime stage
FROM node:22-alpine AS runtime
WORKDIR /app

RUN apk add --no-cache curl openssl \
    && mkdir -p /app/storage/receipts /app/logs \
    && chown -R node:node /app

COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/package.json ./package.json

USER node

ENV NODE_ENV=production \
    PORT=8081 \
    UPLOAD_DIRECTORY=/app/storage/receipts \
    APP_RECEIPT_STORAGE_DIR=/app/storage/receipts

EXPOSE 8081

HEALTHCHECK --interval=20s --timeout=5s --start-period=20s --retries=5 \
  CMD curl -fsS http://127.0.0.1:8081/api/health || exit 1

CMD ["node", "dist/main"]
