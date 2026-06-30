import { createWriteStream, promises as fs } from "fs";
import path from "path";
import archiver from "archiver";
import { Worker } from "bullmq";
import { connection } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { QUEUE, type ExportJobData } from "@/lib/queues";
import { ensureStorage, subdirPath, fileExists } from "@/lib/storage";
import type { Image, Prisma } from "@prisma/client";

// Builds a ZIP for an Export record as a background job (never in a request).
export function startExportWorker() {
  return new Worker<ExportJobData>(
    QUEUE.export,
    async (job) => {
      const exportRec = await prisma.export.findUnique({ where: { id: job.data.exportId } });
      if (!exportRec) throw new Error(`Export ${job.data.exportId} not found`);

      await prisma.export.update({
        where: { id: exportRec.id },
        data: { status: "processing" },
      });

      try {
        const images = await selectImages(exportRec.kind, exportRec.imageIds);
        await ensureStorage();
        const zipPath = path.join(subdirPath("exports"), `${exportRec.id}.zip`);

        await writeZip(zipPath, images);

        await prisma.export.update({
          where: { id: exportRec.id },
          data: { status: "ready", zipPath, imageCount: images.length },
        });
        return { imageCount: images.length, zipPath };
      } catch (err) {
        await prisma.export.update({
          where: { id: exportRec.id },
          data: { status: "failed", error: (err as Error).message },
        });
        throw err;
      }
    },
    { connection, concurrency: 1 },
  );
}

async function selectImages(
  kind: string,
  imageIds: Prisma.JsonValue | null,
): Promise<Image[]> {
  if (kind === "final_approved") {
    return prisma.image.findMany({ where: { finalApproved: true } });
  }
  if (kind === "processed") {
    return prisma.image.findMany({ where: { processed: true } });
  }
  // "selected"
  const ids = Array.isArray(imageIds) ? (imageIds as string[]) : [];
  return prisma.image.findMany({ where: { id: { in: ids } } });
}

function writeZip(zipPath: string, images: Image[]): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const output = createWriteStream(zipPath);
    const archive = archiver("zip", { zlib: { level: 9 } });

    output.on("close", () => resolve());
    archive.on("error", (err) => reject(err));
    archive.pipe(output);

    const manifest: unknown[] = [];
    const appendIfExists = async (p: string | null, name: string) => {
      if (p && (await fileExists(p))) archive.file(p, { name });
    };

    (async () => {
      for (const img of images) {
        const base = `${img.id}`;
        await appendIfExists(img.processedPath, `${base}/processed.png`);
        await appendIfExists(img.croppedPath, `${base}/cropped.jpg`);
        await appendIfExists(img.originalPath, `${base}/original${path.extname(img.originalPath ?? ".jpg")}`);
        manifest.push({
          id: img.id,
          sourceProvider: img.sourceProvider,
          sourceUrl: img.sourceUrl,
          imageUrl: img.imageUrl,
          license: img.sourceLicense,
          creator: img.sourceCreator,
          detectedText: img.detectedText,
          similarity: img.similarity,
          bbox: {
            x: img.bboxX,
            y: img.bboxY,
            width: img.bboxWidth,
            height: img.bboxHeight,
            confidence: img.bboxConfidence,
          },
        });
      }
      archive.append(JSON.stringify(manifest, null, 2), { name: "manifest.json" });
      await archive.finalize();
    })().catch(reject);
  });
}
