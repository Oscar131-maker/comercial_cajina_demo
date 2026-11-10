# Comercial Cajina — demo full stack (React + FastAPI + PostgreSQL)
# Railway detecta este Dockerfile automáticamente.

# ---- etapa 1: build del frontend ----
FROM node:20-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- etapa 2: backend + frontend estático ----
FROM python:3.12-slim
WORKDIR /app/backend

COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ .
COPY --from=frontend /app/frontend/dist /app/frontend/dist

EXPOSE 8000
# Railway inyecta PORT y DATABASE_URL (con el plugin de Postgres).
CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
