# Этап сборки фронтенда
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Этап сборки бэкенда
FROM node:22-alpine AS backend-build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# Финальный образ
FROM node:22-alpine
WORKDIR /app

# Копируем собранные бэкенд и фронтенд
COPY --from=backend-build /app/backend/dist ./backend/dist
COPY --from=backend-build /app/backend/package*.json ./backend/
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

# Устанавливаем только продакшен-зависимости бэкенда
WORKDIR /app/backend
RUN npm ci --omit=dev

# Статические файлы фронтенда раздаются бэкендом
ENV STATIC_DIR=../frontend/dist
ENV PORT=3000

EXPOSE 3000

CMD ["node", "dist/server.js"]
