FROM node:22-bookworm-slim AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build
FROM node:22-bookworm-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY backend/ ./
COPY --from=web /app/frontend/dist /app/frontend/dist
# The bare image is deliberately not a public service. Compose opts into a
# development-only bind inside the container; host ports remain loopback-only.
ENV NODE_ENV=production
ENV HOSTEL_BIND_HOST=127.0.0.1
EXPOSE 5001
CMD ["node","server.js"]
