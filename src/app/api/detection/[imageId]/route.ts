import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";
import { detectionQueue } from "@/lib/queues";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: { imageId: string } }) {
  return handle(async () => {
    const img = await prisma.image.findUnique({ where: { id: params.imageId } });
    if (!img) return fail("Image not found", 404);
    if (!img.manualApproved) return fail("Image not manually approved", 409);
    const updated = await prisma.image.update({
      where: { id: img.id },
      data: { status: "detection_pending", detectionStatus: "pending" },
    });
    await detectionQueue.add("run", { imageId: img.id });
    return ok(updated);
  });
}
