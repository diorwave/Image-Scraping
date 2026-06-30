import { env } from "./env";
import { getOpenAI, dataUrl } from "./openaiClient";
import type { DetectionResult } from "./detectionClient";

// Bounding-box detection using an OpenAI vision model (e.g. gpt-5.5) instead of
// the local YOLO worker. Used when DETECTION_BACKEND="openai". The human still
// reviews/approves the red box afterwards, so approximate coordinates are fine.

const PROMPT = `You are a traffic-sign detector. Find the single most prominent road/traffic sign in the image (prefer rectangular regulatory, lane-control, mile-marker, or instruction-style English signs; otherwise the largest, clearest sign).

Return STRICT JSON only, no prose:
{"found": true, "x": <int>, "y": <int>, "width": <int>, "height": <int>, "confidence": <0..1>}
Coordinates are PIXELS in the original image, top-left origin. The image is EXACTLY {W} pixels wide and {H} pixels tall — every value must lie within those bounds (0 <= x, x+width <= {W}, 0 <= y, y+height <= {H}).
If no road sign is visible, return {"found": false}.`;

export async function detectSignWithVision(
  image: Buffer,
  width: number,
  height: number,
): Promise<DetectionResult> {
  if (!width || !height) {
    return { success: false, error: "Unknown image dimensions for detection." };
  }

  const resp = await getOpenAI().chat.completions.create({
    model: env.openaiDetectionModel,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT.replaceAll("{W}", String(width)).replaceAll("{H}", String(height)) },
          { type: "image_url", image_url: { url: dataUrl(image), detail: "high" } },
        ],
      },
    ],
  });

  const raw = resp.choices[0]?.message?.content ?? "{}";
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { success: false, error: "Detector returned non-JSON." };
  }

  if (!parsed.found) {
    return { success: false, error: "No traffic sign detected" };
  }

  // Clamp to image bounds so a slightly out-of-range guess can't break cropping.
  const x = clamp(Number(parsed.x), 0, width - 1);
  const y = clamp(Number(parsed.y), 0, height - 1);
  const w = clamp(Number(parsed.width), 1, width - x);
  const h = clamp(Number(parsed.height), 1, height - y);
  const confidence = clampFloat(Number(parsed.confidence ?? 0.5), 0, 1);

  if (!Number.isFinite(x) || !Number.isFinite(y) || w < 1 || h < 1) {
    return { success: false, error: "Detector returned invalid coordinates." };
  }

  return { success: true, bbox: { x, y, width: w, height: h, confidence } };
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}
function clampFloat(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}
