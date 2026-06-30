import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: { jobId: string } }) {
  return handle(async () => {
    const grouped = await prisma.image.groupBy({
      by: ["aiStatus"],
      where: { searchJobId: params.jobId },
      _count: { _all: true },
    });
    const counts = { none: 0, pending: 0, processing: 0, accepted: 0, rejected: 0, failed: 0 };
    for (const g of grouped) {
      const key = g.aiStatus as keyof typeof counts;
      if (key in counts) counts[key] = g._count._all;
    }
    return ok(counts);
  });
}
