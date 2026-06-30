import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  return handle(async () => {
    const [
      totalFound,
      openverseCount,
      serpApiCount,
      manuallyApproved,
      rejected,
      detectionReady,
      detectionFailed,
      bboxApproved,
      bboxRejected,
      aiAccepted,
      aiRejected,
      finalApproved,
      processed,
      exportReady,
    ] = await Promise.all([
      prisma.image.count(),
      prisma.image.count({ where: { sourceProvider: "openverse" } }),
      prisma.image.count({ where: { sourceProvider: "serpapi" } }),
      prisma.image.count({ where: { manualApproved: true } }),
      prisma.image.count({ where: { status: "rejected" } }),
      prisma.image.count({ where: { detectionStatus: "ready" } }),
      prisma.image.count({ where: { detectionStatus: "failed" } }),
      prisma.image.count({ where: { bboxApproved: true } }),
      prisma.image.count({ where: { status: "bbox_rejected" } }),
      prisma.image.count({ where: { aiStatus: "accepted" } }),
      prisma.image.count({ where: { aiStatus: "rejected" } }),
      prisma.image.count({ where: { finalApproved: true } }),
      prisma.image.count({ where: { processed: true } }),
      prisma.export.count({ where: { status: "ready" } }),
    ]);
    return ok({
      totalFound,
      openverseCount,
      serpApiCount,
      manuallyApproved,
      rejected,
      detectionReady,
      detectionFailed,
      bboxApproved,
      bboxRejected,
      aiAccepted,
      aiRejected,
      finalApproved,
      processed,
      exportReady,
    });
  });
}
