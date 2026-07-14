FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache curl

FROM base AS deps
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY src/ ./src/
EXPOSE 3006
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD curl -f http://localhost:3006/health || exit 1
USER node
CMD ["node","src/server.js"]
