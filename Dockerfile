FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8008 \
    LOG_LEVEL=INFO

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY chargeproof_engine ./chargeproof_engine
COPY backend ./backend
COPY simulator ./simulator
COPY main.py ./

EXPOSE 8008

CMD ["python", "main.py"]
