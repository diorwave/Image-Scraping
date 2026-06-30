import sharp from "sharp";

export interface Bbox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const TARGET_SIZE = 1024;
const MARGIN_RATIO = 0.12; // safe margin around the detected sign

export interface ProbedImage {
  buffer: Buffer;
  width: number;
  height: number;
}

export async function probe(buf: Buffer): Promise<ProbedImage> {
  const meta = await sharp(buf).metadata();
  return { buffer: buf, width: meta.width ?? 0, height: meta.height ?? 0 };
}

export async function makeThumbnail(buf: Buffer, max = 480): Promise<Buffer> {
  return sharp(buf)
    .resize(max, max, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();
}

// Crop to the bbox (with a safe margin) and pad to a centered square — never
// stretching the sign — then resize to exactly 1024x1024.
export async function cropAndSquare(
  buf: Buffer,
  bbox: Bbox,
): Promise<{ cropped: Buffer; processed: Buffer }> {
  const meta = await sharp(buf).metadata();
  const imgW = meta.width ?? 0;
  const imgH = meta.height ?? 0;
  if (!imgW || !imgH) throw new Error("Could not read image dimensions.");

  const marginX = Math.round(bbox.width * MARGIN_RATIO);
  const marginY = Math.round(bbox.height * MARGIN_RATIO);

  const left = clamp(bbox.x - marginX, 0, imgW - 1);
  const top = clamp(bbox.y - marginY, 0, imgH - 1);
  const right = clamp(bbox.x + bbox.width + marginX, 1, imgW);
  const bottom = clamp(bbox.y + bbox.height + marginY, 1, imgH);

  const cropW = Math.max(1, right - left);
  const cropH = Math.max(1, bottom - top);

  const cropped = await sharp(buf)
    .extract({ left, top, width: cropW, height: cropH })
    .jpeg({ quality: 90 })
    .toBuffer();

  // Pad the crop to a centered square (transparent/white), then resize to 1024.
  const side = Math.max(cropW, cropH);
  const processed = await sharp(cropped)
    .resize(side, side, {
      fit: "contain",
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .resize(TARGET_SIZE, TARGET_SIZE, { fit: "fill" }) // square->square: no distortion
    .png()
    .toBuffer();

  return { cropped, processed };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}
