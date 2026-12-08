# Built from the repository root: the web app depends on the npm workspaces in src/packages.
FROM node:22-slim
WORKDIR /app

COPY package.json package-lock.json tsconfig*.json ./
COPY src/packages/design-system/package.json src/packages/design-system/
COPY src/packages/shared/package.json src/packages/shared/
COPY src/web/package.json src/web/
COPY src/studio/package.json src/studio/
RUN --mount=type=cache,target=/root/.npm npm ci --workspace=@dm-tool/web --include-workspace-root

COPY src/packages src/packages
COPY src/web src/web
RUN npm run build --workspace=@dm-tool/web && mv src/web/dist /app/dist
