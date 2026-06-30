# Road Sign Detection Worker

A standalone Python microservice for the **Road Sign Image Collector** project.
It exposes a small HTTP API that runs [Ultralytics YOLO](https://docs.ultralytics.com/)
on an image file and returns a single primary bounding box for a traffic sign.

It is called by the Next.js BullMQ worker over HTTP. The Next.js side reads
`PYTHON_DETECTION_WORKER_URL` (default `http://localhost:8008`) and POSTs to
`${url}/detect`, so this service listens on port **8008** by default.

## Requirements

- Python 3.9+
- The dependencies in `requirements.txt` (FastAPI, uvicorn, ultralytics, Pillow, pydantic)

## Setup

```bash
cd python-worker

# Create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

## Model

By default the service uses `yolov8n.pt`, a generic **COCO**-trained nano model
that Ultralytics **auto-downloads** on first inference. The only sign-relevant
COCO class is `stop sign` (class id 11).

> **For best traffic-sign results, supply a traffic-sign-trained YOLO model.**
> Drop a `.pt` file into this directory (or anywhere) and point `YOLO_MODEL` at
> it. The detection logic prefers any class whose name contains `sign` or
> `traffic`, so a custom model with classes like `traffic_sign`,
> `speed_limit_sign`, etc. works out of the box.

```bash
export YOLO_MODEL=/path/to/traffic-signs.pt
```

## Running

```bash
# Option A: uvicorn directly
uvicorn main:app --port 8008

# Option B: run the module (reads PORT env, default 8008)
python main.py
```

## Environment variables

| Variable     | Default       | Description                                              |
| ------------ | ------------- | -------------------------------------------------------- |
| `PORT`       | `8008`        | Port the service listens on (used by `python main.py`).  |
| `YOLO_MODEL` | `yolov8n.pt`  | Path to the YOLO model weights. Auto-downloaded if name. |

## API

### `GET /health`

```json
{ "status": "ok" }
```

### `POST /detect`

Request:

```json
{ "image_path": "/absolute/path/to/image.jpg" }
```

Success response (HTTP 200) — pixel coordinates in the **original** image,
top-left origin; `confidence` is a float in `[0, 1]` rounded to 2 decimals:

```json
{
  "success": true,
  "bbox": { "x": 120, "y": 80, "width": 420, "height": 560, "confidence": 0.87 }
}
```

Failure response (also HTTP 200) — missing file, unreadable image, or no
detections:

```json
{ "success": false, "error": "No traffic sign detected" }
```

### Selection logic

When YOLO returns multiple detections, the service picks **one** primary box by
maximising:

```
score = confidence * area_fraction  [+ class_bonus if the class name looks sign-like]
```

1. **Sign-like classes win.** Class names containing `sign` or `traffic`
   receive a large bonus, so any sign detection outranks a comparable non-sign
   detection.
2. Among candidates, larger boxes weighted by confidence score higher.
3. If no sign-like class is present, the highest-scoring detection of any class
   is returned anyway, so the pipeline always yields a candidate for a human to
   approve or reject.

### curl example

```bash
curl -s -X POST http://localhost:8008/detect \
  -H 'Content-Type: application/json' \
  -d '{"image_path": "/absolute/path/to/image.jpg"}'
```
