# Medi Cloud web app, served by nginx, which also forwards /api to the API container.
# Build from the repo root: docker build -f apps/web/Dockerfile .
FROM node:25-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --workspace @medi-cloud/web --include-workspace-root=false --ignore-scripts
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
# The app calls /api on its own origin; nginx forwards it to the API container.
RUN npm run build -w @medi-cloud/web

FROM nginx:1.31-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
# MIT asks for the license notice in every copy, images included (kept outside the served folder).
COPY LICENSE /usr/share/licenses/medi-cloud/LICENSE
EXPOSE 80
