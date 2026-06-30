import path from "path";
import type { Image } from "@prisma/client";
import { prisma } from "./prisma";
import { probe } from "./image";
import {
  downloadToBuffer,
  fileExists,
  saveBuffer,
  readFileSafe,
} from "./storage";

// Shared step used by the download, detection, ai, and processing workers:
// make sure the original image is on local disk and dimensions are recorded.
export async function ensureOriginal(
  image: Image,
): Promise<{ buffer: Buffer; width: number; height: number }> {
  if (image.originalPath && (await fileExists(image.originalPath))) {
    const buffer = await readFileSafe(image.originalPath);
    if (image.width && image.height) {
      return { buffer, width: image.width, height: image.height };
    }
    const meta = await probe(buffer);
    await prisma.image.update({
      where: { id: image.id },
      data: { width: meta.width, height: meta.height },
    });
    return { buffer, width: meta.width, height: meta.height };
  }

  const buffer = await downloadToBuffer(image.imageUrl);
  const meta = await probe(buffer);
  const ext = guessExt(image.imageUrl);
  const fullPath = await saveBuffer("originals", `${image.id}${ext}`, buffer);

  await prisma.image.update({
    where: { id: image.id },
    data: { originalPath: fullPath, width: meta.width, height: meta.height },
  });
  return { buffer, width: meta.width, height: meta.height };
}

function guessExt(url: string): string {
  const clean = url.split("?")[0];
  const ext = path.extname(clean).toLowerCase();
  return [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"].includes(ext)
    ? ext
    : ".jpg";
}
