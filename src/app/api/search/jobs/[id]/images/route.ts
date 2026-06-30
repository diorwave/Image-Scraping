import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const images = await prisma.image.findMany({
      where: {
        searchJobId: params.id,
        ...(status ? { status: status as never } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(images);
  });
}
