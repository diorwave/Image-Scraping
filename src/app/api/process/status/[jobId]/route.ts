import { prisma } from "@/lib/prisma";
import { ok, handle } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: { jobId: string } }) {
  return handle(async () => {
    const jobId = params.jobId;
    const [processing, processed, failed, finalApprovedTotal] = await Promise.all([
      prisma.image.count({ where: { searchJobId: jobId, status: "processing" } }),
      prisma.image.count({ where: { searchJobId: jobId, processed: true } }),
      prisma.image.count({ where: { searchJobId: jobId, status: "failed" } }),
      prisma.image.count({ where: { searchJobId: jobId, finalApproved: true } }),
    ]);
    return ok({ processing, processed, failed, finalApprovedTotal });
  });
}
