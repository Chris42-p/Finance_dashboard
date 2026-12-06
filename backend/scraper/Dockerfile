FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY scraper ./scraper
RUN useradd --create-home app
USER app
# Runs once and exits. In AWS, EventBridge Scheduler starts it on a schedule.
ENTRYPOINT ["python", "-m", "scraper.main"]
