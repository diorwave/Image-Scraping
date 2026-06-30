import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";
import { z } from "zod";

export const runtime = "nodejs";

const bodySchema = z.object({ ids: z.array(z.string()) });

export async function POST(req: Request) {
  return handle(async () => {
    const json = await req.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) return fail(parsed.error.message, 400);
    const res = await prisma.image.updateMany({
      where: { id: { in: parsed.data.ids }, aiAnalyzed: true },
      data: { finalApproved: true, status: "final_approved" },
    });
    return ok({ count: res.count });
  });
}
