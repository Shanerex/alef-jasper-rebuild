# Multi-stage build: install + build with node, run with node slim.
# Matches docker-compose.yml: build context is ./web

# --- Dependencies stage ---
FROM node:24-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

# --- Build stage ---
FROM node:24-alpine AS build
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build-time env: the API URL as seen from the server during SSR (Docker network)
ENV API_BASE_URL=http://api:8080

# Payload's config refuses to load without these. They are placeholders for the
# build stage only (nothing connects to a database while building); the runtime
# stage gets the real values from docker-compose.
ENV DATABASE_URL=postgres://build:build@localhost:5432/build
ENV PAYLOAD_SECRET=build-time-placeholder

RUN npm run build

# --- Runtime stage ---
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

# Copy the standalone server output
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

EXPOSE 3000

CMD ["node", "server.js"]
