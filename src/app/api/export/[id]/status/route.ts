import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const rec = await prisma.export.findUnique({ where: { id: params.id } });
    if (!rec) return fail("Export not found", 404);
    return ok(rec);
  });
}
