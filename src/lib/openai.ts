import { env } from "./env";
import { getOpenAI, dataUrl } from "./openaiClient";
import type { Bbox } from "./image";

export interface AiValidation {
  contains_road_sign: boolean;
  box_contains_sign: boolean;
  english_text: boolean;
  detected_text: string;
  vertical_rectangle: boolean;
  similarity: "none" | "low" | "medium" | "high";
  accept: boolean;
  reason: string;
}

const PROMPT = `Analyze this road-sign candidate image for a dataset.

You are given:
1. The full image.
2. A cropped image from the detected red-box area.
3. The bounding-box coordinates.

Return strict JSON only.

Check:
1. Does the full image contain a road sign?
2. Does the detected box contain the road sign?
3. Is the sign written in English?
4. Is the sign readable?
5. Is the sign a vertical rectangular regulatory, lane-control, mile marker, or instruction-style sign?
6. Is it similar to US/UK English road signs such as KEEP RIGHT, THROUGH TRAFFIC KEEP RIGHT, MILE markers, lane-control signs, or other English regulatory signs?
7. Should this image be accepted for the final dataset?

Return exactly this JSON structure:
{
  "contains_road_sign": true,
  "box_contains_sign": true,
  "english_text": true,
  "detected_text": "KEEP RIGHT",
  "vertical_rectangle": true,
  "similarity": "high",
  "accept": true,
  "reason": "The detected box contains a readable English rectangular road sign matching the target style."
}`;

export async function validateImage(
  fullImage: Buffer,
  croppedImage: Buffer,
  bbox: Bbox,
): Promise<AiValidation> {
  const resp = await getOpenAI().chat.completions.create({
    model: env.openaiVisionModel,
    // Note: gpt-5.x only supports the default temperature (1); passing 0 errors.
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          {
            type: "text",
            text: `Bounding box (original-image pixel coordinates): ${JSON.stringify(bbox)}`,
          },
          { type: "text", text: "Full image:" },
          { type: "image_url", image_url: { url: dataUrl(fullImage) } },
          { type: "text", text: "Cropped detected red-box area:" },
          { type: "image_url", image_url: { url: dataUrl(croppedImage) } },
        ],
      },
    ],
  });

  const raw = resp.choices[0]?.message?.content ?? "{}";
  return normalize(JSON.parse(raw));
}

function normalize(obj: Record<string, unknown>): AiValidation {
  const sim = String(obj.similarity ?? "none").toLowerCase();
  return {
    contains_road_sign: Boolean(obj.contains_road_sign),
    box_contains_sign: Boolean(obj.box_contains_sign),
    english_text: Boolean(obj.english_text),
    detected_text: String(obj.detected_text ?? ""),
    vertical_rectangle: Boolean(obj.vertical_rectangle),
    similarity: (["none", "low", "medium", "high"].includes(sim)
      ? sim
      : "none") as AiValidation["similarity"],
    accept: Boolean(obj.accept),
    reason: String(obj.reason ?? ""),
  };
}
