FROM node:20-slim AS web
WORKDIR /web
COPY frontend-react/package.json frontend-react/package-lock.json ./
RUN npm ci
COPY frontend-react/ ./
RUN npm run build

FROM python:3.12-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/flask_app backend/flask_app
COPY --from=web /web/dist frontend-react/dist

RUN useradd --create-home appuser && mkdir instance && chown appuser instance
USER appuser

ENV APP_ENV=production PYTHONUNBUFFERED=1 OMP_THREAD_LIMIT=1 PORT=10000
# One worker: rate limits and background scans live in this process.
CMD gunicorn --chdir backend/flask_app --bind 0.0.0.0:$PORT --workers 1 --threads 8 --timeout 120 app:app
