import { Worker } from "bullmq";
import { connection } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { QUEUE, type DetectionJobData } from "@/lib/queues";
import { env } from "@/lib/env";
import { ensureOriginal } from "@/lib/pipeline";
import { detectSign, type DetectionResult } from "@/lib/detectionClient";
import { detectSignWithVision } from "@/lib/visionDetect";

// Finds the sign bounding box. Backend is configurable (env.detectionBackend):
//   "openai" -> OpenAI vision model (no Python worker required)
//   "yolo"   -> local Python YOLO worker at PYTHON_DETECTION_WORKER_URL
// Only manually-approved images should be enqueued.
export function startDetectionWorker() {
  return new Worker<DetectionJobData>(
    QUEUE.detection,
    async (job) => {
      const image = await prisma.image.findUnique({ where: { id: job.data.imageId } });
      if (!image) throw new Error(`Image ${job.data.imageId} not found`);
      if (!image.manualApproved) {
        throw new Error("Detection requires a manually-approved image.");
      }

      await prisma.image.update({
        where: { id: image.id },
        data: { detectionStatus: "processing", status: "detection_processing" },
      });

      // Any failure below must mark the image detection_failed (never leave it
      // stuck in detection_processing) and must NOT rethrow for an expected
      // "no sign / unreachable" outcome.
      let result: DetectionResult;
      try {
        const { buffer, width, height } = await ensureOriginal(image);
        result =
          env.detectionBackend === "yolo"
            ? await detectSign(
                (await prisma.image.findUniqueOrThrow({ where: { id: image.id } }))
                  .originalPath ?? "",
              )
            : await detectSignWithVision(buffer, width, height);
      } catch (err) {
        await markFailed(image.id, (err as Error).message);
        return { success: false };
      }

      if (!result.success || !result.bbox) {
        await markFailed(image.id, result.error ?? "No traffic sign detected");
        return { success: false };
      }

      const { x, y, width, height, confidence } = result.bbox;
      await prisma.image.update({
        where: { id: image.id },
        data: {
          detectionStatus: "ready",
          status: "detection_ready",
          bboxX: Math.round(x),
          bboxY: Math.round(y),
          bboxWidth: Math.round(width),
          bboxHeight: Math.round(height),
          bboxConfidence: confidence,
          // a new detection invalidates any previous box approval
          bboxApproved: false,
          bboxRejectedReason: null,
        },
      });
      return { success: true, confidence };
    },
    { connection, concurrency: 3 },
  );
}

async function markFailed(imageId: string, reason: string) {
  await prisma.image.update({
    where: { id: imageId },
    data: {
      detectionStatus: "failed",
      status: "detection_failed",
      bboxRejectedReason: reason,
    },
  });
}
