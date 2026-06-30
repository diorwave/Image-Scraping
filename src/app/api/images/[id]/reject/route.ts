import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    const reason: string | undefined = body?.reason;
    const img = await prisma.image.findUnique({ where: { id: params.id } });
    if (!img) return fail("Image not found", 404);
    const updated = await prisma.image.update({
      where: { id: img.id },
      data: { status: "rejected", manualApproved: false, rejectedReason: reason },
    });
    return ok(updated);
  });
}
