import { Worker } from "bullmq";
import { connection } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { QUEUE, type AiJobData } from "@/lib/queues";
import { ensureOriginal } from "@/lib/pipeline";
import { cropAndSquare, type Bbox } from "@/lib/image";
import { validateImage } from "@/lib/openai";
import type { Prisma } from "@prisma/client";

// OpenAI validation. Strictly gated: only manually-approved, detection-ready,
// bbox-approved images may reach here.
export function startAiWorker() {
  return new Worker<AiJobData>(
    QUEUE.ai,
    async (job) => {
      const image = await prisma.image.findUnique({ where: { id: job.data.imageId } });
      if (!image) throw new Error(`Image ${job.data.imageId} not found`);

      if (
        !image.manualApproved ||
        image.detectionStatus !== "ready" ||
        !image.bboxApproved
      ) {
        throw new Error(
          "AI analysis requires manual approval + detection ready + approved box.",
        );
      }
      if (
        image.bboxX == null ||
        image.bboxY == null ||
        image.bboxWidth == null ||
        image.bboxHeight == null
      ) {
        throw new Error("Missing bounding box coordinates.");
      }

      await prisma.image.update({
        where: { id: image.id },
        data: { aiStatus: "processing", status: "ai_processing" },
      });

      try {
        const { buffer } = await ensureOriginal(image);
        const bbox: Bbox = {
          x: image.bboxX,
          y: image.bboxY,
          width: image.bboxWidth,
          height: image.bboxHeight,
        };
        const { cropped } = await cropAndSquare(buffer, bbox);
        const result = await validateImage(buffer, cropped, bbox);

        await prisma.image.update({
          where: { id: image.id },
          data: {
            aiAnalyzed: true,
            aiStatus: result.accept ? "accepted" : "rejected",
            status: result.accept ? "ai_accepted" : "ai_rejected",
            aiApproved: result.accept,
            aiBoxContainsSign: result.box_contains_sign,
            aiReason: result.reason,
            detectedText: result.detected_text,
            similarity: result.similarity,
            aiRaw: result as unknown as Prisma.InputJsonValue,
          },
        });
        return { accept: result.accept };
      } catch (err) {
        // AI failure leaves the image at bbox_approved so the user can retry.
        await prisma.image.update({
          where: { id: image.id },
          data: { aiStatus: "failed", status: "bbox_approved" },
        });
        throw err;
      }
    },
    { connection, concurrency: 2 },
  );
}
