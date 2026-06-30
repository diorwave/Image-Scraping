import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const img = await prisma.image.findUnique({ where: { id: params.id } });
    if (!img) return fail("Image not found", 404);
    if (img.aiAnalyzed !== true) return fail("not AI-analyzed", 409);
    const updated = await prisma.image.update({
      where: { id: img.id },
      data: { finalApproved: true, status: "final_approved" },
    });
    return ok(updated);
  });
}
