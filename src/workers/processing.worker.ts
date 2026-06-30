import { Worker } from "bullmq";
import { connection } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { QUEUE, type ProcessingJobData } from "@/lib/queues";
import { ensureOriginal } from "@/lib/pipeline";
import { cropAndSquare, makeThumbnail, type Bbox } from "@/lib/image";
import { saveBuffer } from "@/lib/storage";

// Processes a final-approved image into thumbnail + cropped sign + 1024x1024.
export function startProcessingWorker() {
  return new Worker<ProcessingJobData>(
    QUEUE.processing,
    async (job) => {
      const image = await prisma.image.findUnique({ where: { id: job.data.imageId } });
      if (!image) throw new Error(`Image ${job.data.imageId} not found`);
      if (!image.finalApproved) {
        throw new Error("Processing requires a final-approved image.");
      }
      if (
        image.bboxX == null ||
        image.bboxY == null ||
        image.bboxWidth == null ||
        image.bboxHeight == null
      ) {
        throw new Error("Missing approved bounding box for processing.");
      }

      await prisma.image.update({
        where: { id: image.id },
        data: { status: "processing" },
      });

      try {
        const { buffer } = await ensureOriginal(image);
        const bbox: Bbox = {
          x: image.bboxX,
          y: image.bboxY,
          width: image.bboxWidth,
          height: image.bboxHeight,
        };

        const thumb = await makeThumbnail(buffer);
        const { cropped, processed } = await cropAndSquare(buffer, bbox);

        const thumbnailPath = await saveBuffer("thumbnails", `${image.id}.jpg`, thumb);
        const croppedPath = await saveBuffer("cropped", `${image.id}.jpg`, cropped);
        const processedPath = await saveBuffer("processed", `${image.id}.png`, processed);

        await prisma.image.update({
          where: { id: image.id },
          data: {
            thumbnailPath,
            croppedPath,
            processedPath,
            processed: true,
            status: "processed",
          },
        });
        return { processed: true };
      } catch (err) {
        await prisma.image.update({
          where: { id: image.id },
          data: { processed: false, status: "failed" },
        });
        throw err;
      }
    },
    { connection, concurrency: 3 },
  );
}
