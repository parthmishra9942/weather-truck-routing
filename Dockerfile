FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ backend/
COPY --from=web /web/dist frontend/dist
ENV DJANGO_DEBUG=0
WORKDIR /app/backend
CMD gunicorn config.wsgi --bind 0.0.0.0:${PORT:-8000} --threads 4 --timeout 90
