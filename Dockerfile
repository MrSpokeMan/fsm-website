# syntax=docker/dockerfile:1

# Pinned tags. Both images publish linux/amd64 and linux/arm64.
ARG NODE_IMAGE=node:26.1.0-alpine
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.29.4-alpine

FROM ${NODE_IMAGE} AS build
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# The pnpm version comes from "packageManager" in package.json.
RUN npm install -g "$(node -p "require('./package.json').packageManager")"
RUN --mount=type=cache,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store
COPY . .
RUN pnpm build

# Runtime: unprivileged nginx (runs as uid 101, listens on 8080).
FROM ${NGINX_IMAGE} AS runtime
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
EXPOSE 8080
