import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";
import { aiQueue } from "@/lib/queues";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: { imageId: string } }) {
  return handle(async () => {
    const img = await prisma.image.findUnique({ where: { id: params.imageId } });
    if (!img) return fail("Image not found", 404);
    if (!(img.manualApproved && img.detectionStatus === "ready" && img.bboxApproved)) {
      return fail("Image not ready for AI analysis", 409);
    }
    const updated = await prisma.image.update({
      where: { id: img.id },
      data: { status: "ai_pending", aiStatus: "pending" },
    });
    await aiQueue.add("run", { imageId: img.id });
    return ok(updated);
  });
}
