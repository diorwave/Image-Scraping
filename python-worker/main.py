"""FastAPI microservice for YOLO traffic-sign detection.

Exposes:
    POST /detect  -> run detection on an absolute image path
    GET  /health  -> liveness probe

Listens on port 8008 by default (override with the PORT env var). Called by
the Next.js BullMQ worker over HTTP (see PYTHON_DETECTION_WORKER_URL).
"""

from __future__ import annotations

import os

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from detector import detect_sign

app = FastAPI(
    title="Road Sign Detection Worker",
    description="YOLO-based traffic-sign detection microservice.",
    version="1.0.0",
)

# CORS open: this service sits behind the Next.js worker; allow any origin so
# it can be called from the app or local tooling without preflight friction.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DetectRequest(BaseModel):
    """Request body for POST /detect."""

    image_path: str


@app.get("/health")
def health() -> dict:
    """Liveness probe."""
    return {"status": "ok"}


@app.post("/detect")
def detect(request: DetectRequest) -> dict:
    """Detect the primary traffic sign in the image at ``image_path``.

    Always returns HTTP 200. The body carries ``success: true`` with a
    ``bbox`` on success, or ``success: false`` with an ``error`` message on
    failure (missing file, unreadable image, or no detections).
    """
    return detect_sign(request.image_path)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8008"))
    uvicorn.run("main:app", host="0.0.0.0", port=port)
