import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: { imageId: string } }) {
  return handle(async () => {
    const img = await prisma.image.findUnique({ where: { id: params.imageId } });
    if (!img) return fail("Image not found", 404);
    if (img.detectionStatus !== "ready") return fail("detection not ready", 409);
    const updated = await prisma.image.update({
      where: { id: img.id },
      data: { bboxApproved: true, status: "bbox_approved", aiStatus: "pending" },
    });
    return ok(updated);
  });
}
