# syntax=docker/dockerfile:1

# --- Stage 1: build the React frontend (CRA -> /fe/build) ---
FROM node:22-bookworm AS frontend
WORKDIR /fe
COPY package.json package-lock.json ./
RUN npm ci
COPY public ./public
COPY src ./src
RUN npm run build

# --- Stage 2: build the TypeScript backend (-> /app/backend/dist) ---
FROM node:22-bookworm AS backend-build
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build

# --- Stage 3: runtime (prod deps only) ---
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=backend-build /app/backend/dist ./dist
# index.js resolves the React build at __dirname/../../build => /app/build
COPY --from=frontend /fe/build /app/build
EXPOSE 5000
CMD ["node", "dist/index.js"]
