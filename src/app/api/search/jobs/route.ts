import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  return handle(async () => {
    const jobs = await prisma.searchJob.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return ok(jobs);
  });
}
