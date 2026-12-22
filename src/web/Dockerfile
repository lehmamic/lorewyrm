# Built from the repository root: the web app depends on the npm workspaces in src/packages.
FROM node:22-slim
WORKDIR /app

COPY package.json package-lock.json tsconfig*.json ./
COPY src/packages/design-system/package.json src/packages/design-system/
COPY src/packages/plugin-host-worker/package.json src/packages/plugin-host-worker/
COPY src/packages/shared/package.json src/packages/shared/
COPY src/packages/plugin-api/package.json src/packages/plugin-api/
COPY src/web/package.json src/web/
COPY src/studio/package.json src/studio/
COPY src/systems src/systems
RUN --mount=type=cache,target=/root/.npm npm ci --workspace=@lorewyrm/web --include-workspace-root

COPY relay.config.json lingui.config.ts ./
COPY tooling tooling
COPY src/schema.graphql src/
COPY src/packages src/packages
COPY src/web src/web
# relay.config.json lists the Studio sources too; the compiler requires every source folder to exist
RUN mkdir -p src/studio/src/renderer/src
RUN npm run build --workspace=@lorewyrm/web && mv src/web/dist /app/dist
