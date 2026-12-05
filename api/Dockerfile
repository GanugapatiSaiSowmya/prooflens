FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 MODEL_PATH=/app/model/model.onnx
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Download the detector once at build time (Detectra, ~44 MB, MIT licence).
ARG MODEL_URL=https://huggingface.co/Vontra/detectra-v1/resolve/main/model.onnx
RUN mkdir -p /app/model && python -c "import urllib.request,sys; urllib.request.urlretrieve(sys.argv[1], '/app/model/model.onnx')" "$MODEL_URL"

COPY app ./app

RUN useradd -m appuser && chown -R appuser /app
USER appuser

EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
