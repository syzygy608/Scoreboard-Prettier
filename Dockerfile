FROM oven/bun:1.4.5 AS runtime

FROM node:22-trixie-slim AS build
WORKDIR /app
COPY --from=runtime /usr/local/bin/bun /usr/local/bin/bun
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY index.html vite.config.ts ./
COPY src ./src
COPY server ./server
RUN node node_modules/vite/bin/vite.js build

FROM runtime
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=build /app/src ./src
COPY --from=build /app/server ./server
USER bun
EXPOSE 4173
CMD ["bun", "server/index.ts"]
