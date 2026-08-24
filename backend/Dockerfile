FROM python:3.11-slim

# Install ffmpeg and system dependencies required by yt-dlp
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    git \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements and install python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend code
COPY . .

# Default environment variables
ENV PORT=8000

# Expose backend port
EXPOSE 8000

# Start Uvicorn server using shell form to dynamically expand PORT variable
CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
