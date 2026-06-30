import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";
import { z } from "zod";

export const runtime = "nodejs";

const bodySchema = z.object({ ids: z.array(z.string()), reason: z.string().optional() });

export async function POST(req: Request) {
  return handle(async () => {
    const json = await req.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) return fail(parsed.error.message, 400);
    const res = await prisma.image.updateMany({
      where: { id: { in: parsed.data.ids } },
      data: { status: "rejected", manualApproved: false, rejectedReason: parsed.data.reason },
    });
    return ok({ count: res.count });
  });
}
