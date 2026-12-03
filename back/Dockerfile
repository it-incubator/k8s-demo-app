# --- build stage: install deps and compile TypeScript
# the build stage runs on the builder's own platform (fast), only the final stage targets the server
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json ./
COPY src ./src
RUN pnpm build && pnpm prune --prod

# --- runtime stage: only compiled code and production deps
FROM node:24-alpine
WORKDIR /app
# Version reported by /api/hello, set by CI (docker build --build-arg APP_VERSION=...)
ARG APP_VERSION=dev
ENV NODE_ENV=production \
    APP_VERSION=$APP_VERSION
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
