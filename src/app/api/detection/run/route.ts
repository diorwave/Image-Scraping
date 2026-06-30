import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/http";
import { detectionQueue } from "@/lib/queues";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    const searchJobId: string | undefined = body?.searchJobId;
    const images = await prisma.image.findMany({
      where: {
        manualApproved: true,
        status: { in: ["manually_approved", "detection_failed", "bbox_rejected"] },
        ...(searchJobId ? { searchJobId } : {}),
      },
      select: { id: true },
    });
    for (const img of images) {
      await prisma.image.update({
        where: { id: img.id },
        data: { status: "detection_pending", detectionStatus: "pending" },
      });
      await detectionQueue.add("run", { imageId: img.id });
    }
    return ok({ queued: images.length });
  });
}
