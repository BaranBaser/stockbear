FROM node:24-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_AUTH_EMAIL_READY=false
RUN npm run build

FROM node:24-slim
ENV NODE_ENV=production
ENV HOST=0.0.0.0 PORT=10000
WORKDIR /app
COPY --from=builder /app/.output ./.output

EXPOSE 10000
USER node
CMD ["node", ".output/server/index.mjs"]
