# syntax=docker/dockerfile:1

# --- Build stage ---
FROM node:18-alpine AS builder
WORKDIR /app

COPY package.json yarn.lock* ./
RUN yarn install --frozen-lockfile || yarn install

COPY . .
RUN yarn build

# --- Production stage ---
FROM node:18-alpine AS final
WORKDIR /app

COPY package.json yarn.lock* ./
RUN yarn install --production --frozen-lockfile || yarn install --production

COPY --from=builder /app/dist ./dist

EXPOSE 9000

CMD ["node", "dist/src/index.js"]