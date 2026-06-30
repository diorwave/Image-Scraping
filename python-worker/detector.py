"""Traffic-sign detection logic for the Road Sign Image Collector.

This module wraps an Ultralytics YOLO model and exposes a single
``detect_sign`` function that selects one primary bounding box from an
image according to a documented class-priority scoring scheme.

The model is loaded lazily as a process-wide singleton so that the first
request pays the load cost (and any auto-download) while subsequent
requests reuse the in-memory model.
"""

from __future__ import annotations

import os
import threading
from typing import Any, Dict, Optional

from PIL import Image

# Environment-configurable model path. Defaults to "yolov8n.pt", a generic
# COCO-trained nano model that Ultralytics auto-downloads on first use. A
# custom traffic-sign-trained model can be supplied by setting YOLO_MODEL to
# its path (e.g. "/models/traffic-signs.pt").
YOLO_MODEL: str = os.environ.get("YOLO_MODEL", "yolov8n.pt")

# Class bonus added to the score for detections whose class name looks like a
# traffic sign. Large enough that any sign-like detection outranks a
# non-sign detection of comparable confidence/area, satisfying priority #1.
_SIGN_CLASS_BONUS: float = 1.0

# Substrings that mark a class name as "sign-like". Covers the COCO
# "stop sign" class (id 11) as well as custom traffic-sign models that emit
# names such as "traffic_sign", "speed_limit_sign", etc.
_SIGN_KEYWORDS = ("sign", "traffic")

# Singleton model state guarded by a lock so concurrent first requests do not
# trigger duplicate loads.
_model: Optional[Any] = None
_model_lock = threading.Lock()


def _get_model() -> Any:
    """Return the shared YOLO model, loading it on first call.

    The import of ``ultralytics`` is deferred to here so that importing this
    module (e.g. for syntax checks) does not require the heavy ML stack.
    """
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                from ultralytics import YOLO  # local import: heavy dependency

                _model = YOLO(YOLO_MODEL)
    return _model


def _is_sign_like(class_name: str) -> bool:
    """Return True if a class name suggests a (traffic) sign."""
    lowered = class_name.lower()
    return any(keyword in lowered for keyword in _SIGN_KEYWORDS)


def _clamp(value: int, low: int, high: int) -> int:
    """Clamp an integer to the inclusive range [low, high]."""
    return max(low, min(high, value))


def detect_sign(image_path: str) -> Dict[str, Any]:
    """Detect the primary traffic sign in an image.

    Parameters
    ----------
    image_path:
        Absolute path to an image file.

    Returns
    -------
    dict
        On success::

            {
                "success": True,
                "bbox": {"x", "y", "width", "height", "confidence"},
            }

        where coordinates are integer pixel values in the ORIGINAL image
        (top-left origin) and ``confidence`` is a float in [0, 1] rounded to
        two decimals.

        On failure (missing/unreadable file, no detections, inference error)::

            {"success": False, "error": "<message>"}

    This function never raises for expected error conditions; it converts
    them into a ``success: False`` payload so the caller's request never
    crashes.
    """
    # --- Validate and open the image with PIL to get true dimensions. ------
    if not image_path or not os.path.isfile(image_path):
        return {"success": False, "error": f"Image not found: {image_path}"}

    try:
        with Image.open(image_path) as img:
            img.verify()  # cheap integrity check; invalidates the handle
        # Re-open after verify() since verify() leaves the image unusable.
        with Image.open(image_path) as img:
            img_width, img_height = img.size
    except Exception as exc:  # unreadable / corrupt / unsupported image
        return {"success": False, "error": f"Unreadable image: {exc}"}

    # --- Run YOLO inference on the file path. ------------------------------
    try:
        model = _get_model()
        results = model(image_path, verbose=False)
    except Exception as exc:
        return {"success": False, "error": f"Inference failed: {exc}"}

    # Ultralytics returns a list of Results (one per image); we sent one.
    if not results:
        return {"success": False, "error": "No traffic sign detected"}

    result = results[0]
    boxes = getattr(result, "boxes", None)
    names: Dict[int, str] = getattr(result, "names", {}) or getattr(
        model, "names", {}
    )

    if boxes is None or len(boxes) == 0:
        return {"success": False, "error": "No traffic sign detected"}

    image_area = float(img_width * img_height) or 1.0

    # ----------------------------------------------------------------------
    # Selection priority (pick the detection with the maximum score):
    #
    #   1. Prefer sign-like classes. Class names containing "sign" or
    #      "traffic" (e.g. COCO "stop sign", or custom "traffic_sign")
    #      receive a large class bonus, so any sign-like detection outranks
    #      a non-sign detection of comparable confidence and size.
    #   2. Among candidates, prefer larger, rectangular-ish boxes weighted by
    #      confidence via:  score = confidence * area_fraction (+ bonus).
    #   3. If no sign-like class is present, the highest-scoring detection of
    #      any class still wins, so the pipeline always produces a candidate
    #      box for a human to approve or reject. Its confidence is reported
    #      as-is (not penalised).
    #
    # score = confidence * area_fraction [+ _SIGN_CLASS_BONUS if sign-like]
    # ----------------------------------------------------------------------
    best_score = -1.0
    best_box: Optional[Dict[str, Any]] = None

    for box in boxes:
        # xyxy is a tensor of shape (1, 4); extract floats robustly.
        xyxy = box.xyxy[0].tolist()
        x1, y1, x2, y2 = (float(v) for v in xyxy)
        confidence = float(box.conf[0])
        class_id = int(box.cls[0])
        class_name = names.get(class_id, str(class_id))

        width = max(0.0, x2 - x1)
        height = max(0.0, y2 - y1)
        area_fraction = (width * height) / image_area

        score = confidence * area_fraction
        if _is_sign_like(class_name):
            score += _SIGN_CLASS_BONUS

        if score > best_score:
            best_score = score
            best_box = {
                "x1": x1,
                "y1": y1,
                "x2": x2,
                "y2": y2,
                "confidence": confidence,
            }

    if best_box is None:
        return {"success": False, "error": "No traffic sign detected"}

    # --- Convert chosen xyxy floats to integer x/y/width/height, clamped. --
    x1 = _clamp(int(round(best_box["x1"])), 0, img_width)
    y1 = _clamp(int(round(best_box["y1"])), 0, img_height)
    x2 = _clamp(int(round(best_box["x2"])), 0, img_width)
    y2 = _clamp(int(round(best_box["y2"])), 0, img_height)

    width = max(0, x2 - x1)
    height = max(0, y2 - y1)

    return {
        "success": True,
        "bbox": {
            "x": x1,
            "y": y1,
            "width": width,
            "height": height,
            "confidence": round(best_box["confidence"], 2),
        },
    }
