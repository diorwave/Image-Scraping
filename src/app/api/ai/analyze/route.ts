import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/http";
import { aiQueue } from "@/lib/queues";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    const searchJobId: string | undefined = body?.searchJobId;
    const images = await prisma.image.findMany({
      where: {
        manualApproved: true,
        detectionStatus: "ready",
        bboxApproved: true,
        aiStatus: { in: ["none", "pending", "failed"] },
        ...(searchJobId ? { searchJobId } : {}),
      },
      select: { id: true },
    });
    for (const img of images) {
      await prisma.image.update({
        where: { id: img.id },
        data: { status: "ai_pending", aiStatus: "pending" },
      });
      await aiQueue.add("run", { imageId: img.id });
    }
    return ok({ queued: images.length });
  });
}
